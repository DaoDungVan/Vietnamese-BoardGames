// Hai trò có cái (Bầu Cua, Xì Dách): đổi trò, nhận cái, thao tác trong ván,
// hẹn giờ tự kinh bài và xử lý người rớt mạng.
import { BadRequestException, Injectable, OnModuleDestroy } from '@nestjs/common';
import {
  Face,
  GameKind,
  XD_MAX_HANDS,
  XD_MAX_SEATS,
  XD_SEATS_PER_DECK,
} from '../../shared/games';
import { dealNewRound, Player, Room } from '../room.model';
import { RoomService } from '../room.service';
import {
  cancelShake,
  nextByCai,
  openBowl,
  setBet,
  shake,
} from './baucua.round';
import { clearFinishedRound, roundActive } from './hold';
import { addDrop } from './score';
import { createDeck, shuffle } from './xidach.logic';
import * as xd from './xidach.round';

// Rớt mạng quá 60 giây thì xử lý; không ai kinh bài thì 10 giây sau máy kinh giùm.
export const DROP_MS = 60_000;
export const CUT_MS = 10_000;

type Seat = { room: Room; player: Player };

@Injectable()
export class TableService implements OnModuleDestroy {
  private readonly drops = new Map<string, NodeJS.Timeout>();
  private readonly cuts = new Map<string, NodeJS.Timeout>();

  constructor(private readonly rooms: RoomService) {
    rooms.on('offline', (room: Room, player: Player) => this.watch(room, player));
    rooms.on('online', (room: Room, player: Player) => this.unwatch(room, player.token));
    rooms.on('destroyed', (room: Room) => this.forgetRoom(room));
  }

  onModuleDestroy(): void {
    for (const timer of [...this.drops.values(), ...this.cuts.values()]) {
      clearTimeout(timer);
    }
  }

  // Chủ phòng đổi trò giữa hai ván, giữ mã và người chơi.
  setGame(socketId: string, game: GameKind): void {
    const { room, player } = this.rooms.seatOf(socketId);
    if (room.hostToken !== player.token) {
      throw new BadRequestException('Chỉ chủ phòng đổi trò được');
    }
    if (room.event) throw new BadRequestException('Phòng event chỉ chơi lô tô');
    if (roundActive(room)) {
      throw new BadRequestException('Đợi hết ván rồi đổi trò');
    }
    if (room.game === game) return;
    clearFinishedRound(room);
    room.bauCua.bets.clear();
    room.xiDach.bets.clear();
    // Về lô tô thì phát tờ mới, không dùng lại tờ đã chơi dở.
    if (game === 'loto' || room.status === 'finished') dealNewRound(room, this.rooms.random);
    room.game = game;
    this.changed(room);
  }

  claimCai(socketId: string): void {
    const { room, player } = this.tableSeat(socketId);
    if (room.cai) throw new BadRequestException('Đã có người làm cái');
    if (roundActive(room)) throw new BadRequestException('Đợi hết ván');
    clearFinishedRound(room);
    // Cái không đặt.
    room.bauCua.bets.delete(player.token);
    room.xiDach.bets.delete(player.token);
    room.cai = player.token;
    this.changed(room);
  }

  releaseCai(socketId: string): void {
    const { room } = this.caiSeat(socketId);
    if (roundActive(room)) {
      throw new BadRequestException('Đợi hết ván rồi mới nghỉ làm cái');
    }
    room.cai = '';
    clearFinishedRound(room);
    this.changed(room);
  }

  bauCuaBet(socketId: string, face: Face, amount: number): void {
    const { room, player } = this.tableSeat(socketId, 'baucua');
    setBet(room, player, face, amount);
    this.changed(room);
  }

  shake(socketId: string): void {
    const { room, player } = this.tableSeat(socketId, 'baucua');
    shake(room, player, this.rooms.random);
    this.changed(room);
  }

  open(socketId: string): void {
    const { room, player } = this.tableSeat(socketId, 'baucua');
    openBowl(room, player);
    this.finished(room);
  }

  bauCuaNext(socketId: string): void {
    const { room, player } = this.tableSeat(socketId, 'baucua');
    nextByCai(room, player);
    this.changed(room);
  }

  // Đặt điểm cho tụ `tu`; amount 0 là bỏ tụ đó (và tụ sau).
  xiDachBet(socketId: string, amount: number, tu = 0): void {
    const { room, player } = this.tableSeat(socketId, 'xidach');
    const state = room.xiDach;
    // Hết ván phải chờ cái mở ván mới, để cả bàn kịp xem bài đã lật.
    if (state.phase !== 'betting') {
      throw new BadRequestException(
        state.phase === 'done' ? 'Chờ cái bấm Ván mới' : 'Ván đã bắt đầu, đợi ván sau',
      );
    }
    if (room.cai === player.token) throw new BadRequestException('Cái không đặt điểm');
    const bets = [...(state.bets.get(player.token) ?? [])];
    if (!amount) bets.length = Math.min(tu, bets.length);
    else {
      if (!bets.length && state.bets.size >= XD_MAX_SEATS - 1) {
        throw new BadRequestException(`Bàn đã đủ ${XD_MAX_SEATS} người`);
      }
      bets[Math.min(tu, bets.length, XD_MAX_HANDS - 1)] = amount;
    }
    if (bets.length) state.bets.set(player.token, bets);
    else state.bets.delete(player.token);
    this.changed(room);
  }

  // Cái xào xong: đưa xấp bài cho người kế tiếp kinh.
  shuffle(socketId: string): void {
    const { room, player } = this.caiSeat(socketId, 'xidach');
    const state = room.xiDach;
    if (state.phase !== 'betting') throw new BadRequestException('Ván đã bắt đầu');
    const players = Array.from(room.players.values()).filter((p) => state.bets.has(p.token));
    if (!players.length) throw new BadRequestException('Chưa ai đặt điểm');
    const hands = players.reduce((sum, p) => sum + state.bets.get(p.token)!.length, 1);
    const decks = Math.ceil(hands / XD_SEATS_PER_DECK);
    xd.prepareDeal(state, shuffle(createDeck(decks), this.rooms.random), players, player);
    this.armCut(room);
    this.changed(room);
  }

  cut(socketId: string, percent: number): void {
    const { room, player } = this.tableSeat(socketId, 'xidach');
    if (room.xiDach.phase !== 'cutting' || room.xiDach.cutter !== player.token) {
      throw new BadRequestException('Chưa tới lượt bạn kinh bài');
    }
    this.deal(room, percent);
  }

  draw(socketId: string): void {
    this.act(socketId, (state, token) => xd.draw(state, token));
  }

  stand(socketId: string): void {
    this.act(socketId, (state, token) => xd.stand(state, token));
  }

  // id: tụ muốn xét; bỏ trống là xét hết.
  check(socketId: string, id?: string): void {
    this.caiAct(socketId, (state) => xd.check(state, id ? [id] : 'all'));
  }

  skip(socketId: string): void {
    this.caiAct(socketId, (state) => xd.skip(state));
  }

  xiDachNext(socketId: string): void {
    const { room } = this.caiSeat(socketId, 'xidach');
    if (room.xiDach.phase !== 'done') throw new BadRequestException('Ván chưa xong');
    xd.newXiDachRound(room.xiDach);
    this.changed(room);
  }

  private act(socketId: string, action: (state: xd.XiDachState, token: string) => void): void {
    const { room, player } = this.tableSeat(socketId, 'xidach');
    this.apply(room, () => action(room.xiDach, player.token));
  }

  private caiAct(socketId: string, action: (state: xd.XiDachState) => void): void {
    const { room } = this.caiSeat(socketId, 'xidach');
    this.apply(room, () => action(room.xiDach));
  }

  // Luật xì dách báo lỗi bằng Error thường; đổi thành lỗi trả cho người chơi.
  private apply(room: Room, action: () => void): void {
    try {
      action();
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
    if (room.xiDach.phase === 'done') this.finished(room);
    else this.changed(room);
  }

  private armCut(room: Room): void {
    this.clearCut(room);
    this.cuts.set(
      room.code,
      setTimeout(() => {
        if (room.xiDach.phase !== 'cutting') return;
        this.deal(room, 1 + Math.floor(this.rooms.random() * 99));
      }, CUT_MS),
    );
  }

  private clearCut(room: Room): void {
    const timer = this.cuts.get(room.code);
    if (timer) clearTimeout(timer);
    this.cuts.delete(room.code);
  }

  private deal(room: Room, percent: number): void {
    this.clearCut(room);
    xd.cutAndDeal(room.xiDach, percent);
    if (room.xiDach.phase === 'done') this.finished(room);
    else this.changed(room);
  }

  private watch(room: Room, player: Player): void {
    this.unwatch(room, player.token);
    if (room.game === 'loto') return;
    this.drops.set(
      `${room.code}:${player.token}`,
      setTimeout(() => this.dropped(room, player), DROP_MS),
    );
  }

  private unwatch(room: Room, token: string): void {
    const key = `${room.code}:${token}`;
    const timer = this.drops.get(key);
    if (timer) clearTimeout(timer);
    this.drops.delete(key);
  }

  // Rớt mạng quá lâu. Cái thì hủy ván và nhả vai; người chơi thì xử theo từng trò.
  private dropped(room: Room, player: Player): void {
    this.drops.delete(`${room.code}:${player.token}`);
    if (!this.rooms.has(room.code) || player.socketId || room.game === 'loto') return;
    const { token } = player;
    if (room.cai === token) {
      if (roundActive(room)) {
        const board = room.game === 'baucua' ? room.bauCua.board : room.xiDach.board;
        addDrop(board, token, player.name);
      }
      if (room.game === 'baucua') cancelShake(room.bauCua);
      else xd.abort(room.xiDach);
      this.clearCut(room);
      room.cai = '';
      clearFinishedRound(room);
    } else if (room.game === 'baucua') {
      // Đã lắc thì cửa đặt vẫn tính: kết quả không phụ thuộc ai còn mạng.
      if (room.bauCua.phase === 'betting') room.bauCua.bets.delete(token);
    } else if (room.xiDach.phase === 'betting') {
      room.xiDach.bets.delete(token);
    } else {
      xd.drop(room.xiDach, token);
      if (!xd.xdActive(room.xiDach)) this.clearCut(room);
    }
    this.finished(room);
  }

  // Hết ván thì người đang rớt mạng không cần giữ chỗ nữa.
  private finished(room: Room): void {
    if (!roundActive(room)) this.rooms.releaseOffline(room);
    this.changed(room);
  }

  private forgetRoom(room: Room): void {
    this.clearCut(room);
    for (const token of room.players.keys()) this.unwatch(room, token);
  }

  private changed(room: Room): void {
    this.rooms.emit('changed', room.code);
  }

  private tableSeat(socketId: string, game?: GameKind): Seat {
    const seat = this.rooms.seatOf(socketId);
    const current = seat.room.game;
    if (current === 'loto' || (game && current !== game)) {
      throw new BadRequestException('Phòng đang chơi trò khác');
    }
    return seat;
  }

  private caiSeat(socketId: string, game?: GameKind): Seat {
    const seat = this.tableSeat(socketId, game);
    if (seat.room.cai !== seat.player.token) {
      throw new BadRequestException('Chỉ cái mới làm được việc này');
    }
    return seat;
  }
}
