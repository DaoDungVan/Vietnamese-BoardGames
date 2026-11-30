import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'crypto';
import { EventEmitter } from 'events';
import {
  allNumbers,
  createTicket,
  isFullComplete,
  isRowComplete,
  NumberCaller,
  ROWS,
  Rng,
  Ticket,
} from './loto.logic';

export const DRAW_INTERVAL_MS = Symbol('DRAW_INTERVAL_MS');
export const RNG = Symbol('RNG');

export const MAX_PLAYERS = 30;
const NAME_MAX = 20;

export type RoomStatus = 'waiting' | 'playing' | 'finished';

interface Player {
  id: string;
  name: string;
  ticket: Ticket;
  marks: Set<number>;
}

interface Room {
  code: string;
  hostId: string;
  status: RoomStatus;
  players: Map<string, Player>;
  caller: NumberCaller;
  rowWinners: (string | null)[];
  winner: string | null;
  notes: string[];
  timer: NodeJS.Timeout | null;
}

export interface PlayerInfo {
  name: string;
  isHost: boolean;
}

export interface RoomView {
  code: string;
  status: RoomStatus;
  isHost: boolean;
  you: string;
  players: PlayerInfo[];
  ticket: Ticket;
  marks: number[];
  history: number[];
  latest: number | null;
  remaining: number;
  rowWinners: (string | null)[];
  winner: string | null;
  notes: string[];
}

// Phát sự kiện 'changed' (kèm mã phòng) mỗi khi trạng thái phòng đổi,
// để gateway đẩy trạng thái mới tới từng người chơi.
@Injectable()
export class RoomService extends EventEmitter {
  private readonly rooms = new Map<string, Room>();
  private readonly playerRoom = new Map<string, string>();

  constructor(
    @Inject(DRAW_INTERVAL_MS) private readonly drawIntervalMs: number,
    @Inject(RNG) private readonly rng: Rng,
  ) {
    super();
  }

  createRoom(playerId: string, rawName: string): string {
    const name = this.cleanName(rawName);
    this.leave(playerId);
    const code = this.newCode();
    const room: Room = {
      code,
      hostId: playerId,
      status: 'waiting',
      players: new Map(),
      caller: new NumberCaller(this.rng),
      rowWinners: new Array<string | null>(ROWS).fill(null),
      winner: null,
      notes: [],
      timer: null,
    };
    this.rooms.set(code, room);
    this.addPlayer(room, playerId, name);
    this.emit('changed', code);
    return code;
  }

  // Người chơi nhập mã PIN và tên để vào phòng, không cần đăng nhập.
  joinRoom(playerId: string, rawCode: string, rawName: string): void {
    const name = this.cleanName(rawName);
    const room = this.rooms.get(String(rawCode ?? '').trim());
    if (!room) throw new NotFoundException('Không tìm thấy phòng với mã này');
    if (room.status === 'finished') {
      throw new BadRequestException('Ván này đã kết thúc');
    }
    if (room.players.size >= MAX_PLAYERS) {
      throw new BadRequestException('Phòng đã đầy');
    }
    this.leave(playerId);
    this.addPlayer(room, playerId, name);
    this.emit('changed', room.code);
  }

  startGame(playerId: string): void {
    const room = this.roomOf(playerId);
    if (room.hostId !== playerId) {
      throw new BadRequestException('Chỉ chủ phòng mới bắt đầu được');
    }
    if (room.status !== 'waiting') {
      throw new BadRequestException('Ván đã bắt đầu');
    }
    room.status = 'playing';
    room.timer = setInterval(() => this.tick(room.code), this.drawIntervalMs);
    this.emit('changed', room.code);
  }

  mark(playerId: string, n: number): void {
    const { room, player } = this.playingContext(playerId);
    if (!allNumbers(player.ticket).includes(n)) {
      throw new BadRequestException(`Số ${n} không có trên vé của bạn`);
    }
    if (!room.caller.isCalled(n)) {
      throw new BadRequestException(`Số ${n} chưa được gọi`);
    }
    if (player.marks.has(n)) player.marks.delete(n);
    else player.marks.add(n);
    this.emit('changed', room.code);
  }

  // Trả về thông báo riêng cho người bấm Lô.
  claimLo(playerId: string): string {
    const { room, player } = this.playingContext(playerId);
    const isHit = this.playerHit(room, player);
    const claimed: number[] = [];
    const taken: number[] = [];
    let anyComplete = false;
    for (let r = 0; r < ROWS; r++) {
      if (!isRowComplete(player.ticket, r, isHit)) continue;
      anyComplete = true;
      if (room.rowWinners[r] === null) {
        room.rowWinners[r] = player.name;
        claimed.push(r + 1);
      } else {
        taken.push(r + 1);
      }
    }
    if (!anyComplete) {
      return 'Chưa hàng nào đủ 5 số đã đánh dấu.';
    }
    if (claimed.length) {
      room.notes = claimed.map((r) => `${player.name} ăn lô hàng ${r}`);
      this.emit('changed', room.code);
    }
    const parts: string[] = [];
    if (claimed.length) parts.push(`Bạn ăn lô hàng ${claimed.join(', ')}`);
    if (taken.length) parts.push(`hàng ${taken.join(', ')} đã có người ăn`);
    return parts.join(' · ');
  }

  // Trả về thông báo riêng cho người bấm Kinh. Người kinh đầu tiên thắng.
  claimKinh(playerId: string): string {
    const { room, player } = this.playingContext(playerId);
    if (!isFullComplete(player.ticket, this.playerHit(room, player))) {
      return 'Chưa đủ 15 số đã đánh dấu.';
    }
    room.winner = player.name;
    this.finish(room, `${player.name} KINH! Ván kết thúc.`);
    this.emit('changed', room.code);
    return 'Bạn KINH!';
  }

  // Người chơi thoát hoặc mất kết nối. Nếu chủ phòng thoát thì chuyển cho người kế tiếp.
  leave(playerId: string): void {
    const code = this.playerRoom.get(playerId);
    if (!code) return;
    this.playerRoom.delete(playerId);
    const room = this.rooms.get(code);
    if (!room) return;
    room.players.delete(playerId);
    if (room.players.size === 0) {
      if (room.timer) clearInterval(room.timer);
      this.rooms.delete(code);
      return;
    }
    if (room.hostId === playerId) {
      room.hostId = room.players.keys().next().value as string;
    }
    this.emit('changed', code);
  }

  playerIds(code: string): string[] {
    const room = this.rooms.get(code);
    return room ? Array.from(room.players.keys()) : [];
  }

  viewFor(playerId: string): RoomView | null {
    const code = this.playerRoom.get(playerId);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;
    const history = room.caller.history();
    return {
      code: room.code,
      status: room.status,
      isHost: room.hostId === playerId,
      you: player.name,
      players: Array.from(room.players.values()).map((p) => ({
        name: p.name,
        isHost: p.id === room.hostId,
      })),
      ticket: player.ticket,
      marks: [...player.marks].sort((a, b) => a - b),
      history,
      latest: history.length ? history[history.length - 1] : null,
      remaining: room.caller.remaining(),
      rowWinners: [...room.rowWinners],
      winner: room.winner,
      notes: [...room.notes],
    };
  }

  private tick(code: string): void {
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing') return;
    const n = room.caller.draw();
    if (n === null) {
      this.finish(room, 'Đã quay hết 90 số, không ai kinh.');
    } else {
      room.notes = [`Số ${n}`];
      if (room.caller.remaining() === 0) {
        this.finish(room, 'Đã quay hết 90 số, không ai kinh.');
      }
    }
    this.emit('changed', code);
  }

  private finish(room: Room, note: string): void {
    if (room.timer) clearInterval(room.timer);
    room.timer = null;
    room.status = 'finished';
    room.notes = [note];
  }

  private playingContext(playerId: string): { room: Room; player: Player } {
    const room = this.roomOf(playerId);
    const player = room.players.get(playerId);
    if (!player) throw new NotFoundException('Bạn chưa vào phòng nào');
    if (room.status !== 'playing') {
      throw new BadRequestException('Ván chưa bắt đầu hoặc đã kết thúc');
    }
    return { room, player };
  }

  private roomOf(playerId: string): Room {
    const code = this.playerRoom.get(playerId);
    const room = code ? this.rooms.get(code) : undefined;
    if (!room) throw new NotFoundException('Bạn chưa vào phòng nào');
    return room;
  }

  private playerHit(room: Room, player: Player): (n: number) => boolean {
    return (n) => player.marks.has(n) && room.caller.isCalled(n);
  }

  private addPlayer(room: Room, playerId: string, name: string): void {
    room.players.set(playerId, {
      id: playerId,
      name,
      ticket: createTicket(this.rng),
      marks: new Set<number>(),
    });
    this.playerRoom.set(playerId, room.code);
  }

  private cleanName(raw: string): string {
    const name = String(raw ?? '').trim().slice(0, NAME_MAX);
    if (!name) throw new BadRequestException('Vui lòng nhập tên');
    return name;
  }

  // Mã PIN 6 số, không trùng phòng đang mở.
  private newCode(): string {
    for (;;) {
      const code = String(randomInt(100000, 1000000));
      if (!this.rooms.has(code)) return code;
    }
  }
}
