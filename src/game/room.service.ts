import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter } from 'events';
import type { RoomStatus, RoomView, SheetCount } from '../shared/protocol';
import type { Rng } from './loto.logic';
import {
  cleanName,
  createPlayer,
  createRoomState,
  dealNewRound,
  newCode,
  Player,
  Room,
  toView,
} from './room.model';
import { applyPause } from './room.pause';
import { checkKinh, toggleMark } from './room.rules';

export const DRAW_INTERVAL_MS = Symbol('DRAW_INTERVAL_MS');
export const RNG = Symbol('RNG');
// Thời gian giữ chỗ khi không trong ván, và giữ phòng khi không còn ai kết nối.
export const OFFLINE_GRACE_MS = 5 * 60 * 1000;

interface Seat {
  room: Room;
  player: Player;
}

// Một phòng chơi được nhiều ván; chỉ bị xóa khi không còn ai (hoặc không ai kết nối
// quá lâu). Đang trong ván thì khóa phòng, chỉ người đang chơi vào lại được.
// Phát sự kiện 'changed' (kèm mã phòng) mỗi khi trạng thái phòng đổi,
// để gateway đẩy trạng thái mới tới từng người chơi.
@Injectable()
export class RoomService extends EventEmitter {
  private readonly rooms = new Map<string, Room>();
  // socket.id -> chỗ ngồi hiện tại.
  private readonly seats = new Map<string, Seat>();

  constructor(
    @Inject(DRAW_INTERVAL_MS) private readonly drawIntervalMs: number,
    @Inject(RNG) private readonly rng: Rng,
  ) {
    super();
  }

  createRoom(socketId: string, rawName: string, avatar?: string): string {
    const name = cleanName(rawName);
    this.leave(socketId);
    const room = createRoomState(newCode(this.rooms), this.rng);
    this.rooms.set(room.code, room);
    room.hostToken = this.addPlayer(room, socketId, name, avatar).token;
    this.emit('changed', room.code);
    return room.code;
  }

  // Người chơi nhập mã PIN và tên để vào phòng, không cần đăng nhập.
  joinRoom(socketId: string, rawCode: string, rawName: string, avatar?: string): void {
    const name = cleanName(rawName);
    const room = this.rooms.get(String(rawCode ?? '').trim());
    if (!room) throw new NotFoundException('Không tìm thấy phòng với mã này');
    // Đã ở trong phòng này rồi: chỉ gửi lại trạng thái, giữ nguyên tờ dò.
    if (this.seats.get(socketId)?.room === room) {
      this.emit('changed', room.code);
      return;
    }
    // Không cho vào giữa ván: tờ mới có thể đã đủ hàng từ các số đã quay.
    if (room.status === 'playing') {
      throw new BadRequestException(
        'Ván đã bắt đầu, hãy đợi hết ván. Người đang chơi thì bấm "Vào lại phòng".',
      );
    }
    this.leave(socketId);
    this.addPlayer(room, socketId, name, avatar);
    this.emit('changed', room.code);
  }

  // Vào lại đúng chỗ cũ (đúng tờ, đúng số đã đánh) bằng mã bí mật.
  // Trả về socket cũ nếu chỗ này đang mở ở kết nối khác.
  resume(socketId: string, code: string, token: string): string | null {
    const room = this.rooms.get(code);
    const player = room?.players.get(token);
    if (!room || !player) {
      throw new NotFoundException('Phòng đã đóng hoặc không còn chỗ của bạn.');
    }
    const previous = player.socketId;
    if (previous !== socketId) {
      this.leave(socketId);
      if (previous) this.seats.delete(previous);
      if (player.removal) clearTimeout(player.removal);
      player.removal = null;
      player.socketId = socketId;
      this.seats.set(socketId, { room, player });
      this.watchEmpty(room);
    }
    this.emit('changed', room.code);
    return previous === socketId ? null : previous;
  }

  setSheetCount(socketId: string, count: SheetCount): void {
    const { room } = this.hostSeat(socketId, 'waiting');
    room.sheetCount = count;
    this.emit('changed', room.code);
  }

  // Ván 1 tờ: chọn tờ trước khi bắt đầu, vì sau khi quay số thì chọn là lợi thế.
  chooseSheet(socketId: string, sheet: number): void {
    const { room, player } = this.seatOf(socketId);
    if (room.status !== 'waiting' || room.sheetCount !== 1) {
      throw new BadRequestException('Chỉ chọn tờ trước khi bắt đầu ván 1 tờ');
    }
    player.chosen = sheet;
    this.emit('changed', room.code);
  }

  startGame(socketId: string): void {
    const { room } = this.hostSeat(socketId, 'waiting');
    room.status = 'playing';
    for (const player of room.players.values()) {
      // Người đang tạm rớt mạng vẫn có chỗ trong ván.
      if (player.removal) clearTimeout(player.removal);
      player.removal = null;
      // Chưa chọn thì chơi tờ 1.
      if (room.sheetCount === 1) player.chosen ??= 0;
    }
    this.startDrawing(room);
    this.emit('changed', room.code);
  }

  // Tạm dừng thì ngừng quay số; quay tiếp thì đợi trọn một nhịp mới ra số.
  setPaused(socketId: string, paused: boolean): void {
    const { room, player } = this.playingSeat(socketId);
    if (!applyPause(room, player, paused)) return;
    if (paused) this.stopDrawing(room);
    else this.startDrawing(room);
    this.emit('changed', room.code);
  }

  // "Chơi tiếp": giữ phòng và mã, phát tờ mới cho mọi người, quay lại màn chờ.
  playAgain(socketId: string): void {
    const { room } = this.hostSeat(socketId, 'finished');
    dealNewRound(room, this.rng);
    this.emit('changed', room.code);
  }

  mark(socketId: string, n: number): void {
    const { room, player } = this.playingSeat(socketId);
    toggleMark(room, player, n);
    this.emit('changed', room.code);
  }

  // Trả về thông báo riêng cho người bấm Kinh. Người kinh đầu tiên thắng.
  claimKinh(socketId: string): string {
    const { room, player } = this.playingSeat(socketId);
    const result = checkKinh(room, player);
    if (!result.won) return result.message;
    room.winner = player.name;
    this.finish(room, result.note);
    return 'Bạn KINH!';
  }

  // Bấm "Rời phòng". Đang trong ván thì giữ chỗ để vào lại đúng tờ, ngoài ván thì bỏ.
  leave(socketId: string): void {
    const seat = this.seats.get(socketId);
    if (!seat) return;
    this.seats.delete(socketId);
    if (seat.room.status === 'playing') this.goOffline(seat);
    else this.removePlayer(seat.room, seat.player);
  }

  // Mất kết nối (tắt màn hình, rớt mạng, tải lại trang): giữ chỗ.
  disconnect(socketId: string): void {
    const seat = this.seats.get(socketId);
    if (!seat) return;
    this.seats.delete(socketId);
    if (seat.room.status !== 'playing') this.scheduleRemoval(seat);
    this.goOffline(seat);
  }

  has(code: string): boolean {
    return this.rooms.has(code);
  }

  status(code: string): RoomStatus | null {
    return this.rooms.get(code)?.status ?? null;
  }

  // Các kết nối đang mở trong phòng.
  playerIds(code: string): string[] {
    const players = this.rooms.get(code)?.players.values() ?? [];
    return Array.from(players, (p) => p.socketId).filter(
      (id): id is string => id !== null,
    );
  }

  viewFor(socketId: string): RoomView | null {
    const seat = this.seats.get(socketId);
    return seat ? toView(seat.room, seat.player) : null;
  }

  private addPlayer(room: Room, socketId: string, name: string, avatar?: string): Player {
    const player = createPlayer(room, socketId, name, this.rng, avatar);
    room.players.set(player.token, player);
    this.seats.set(socketId, { room, player });
    this.watchEmpty(room);
    return player;
  }

  private goOffline({ room, player }: Seat): void {
    player.socketId = null;
    this.watchEmpty(room);
    this.emit('changed', room.code);
  }

  private scheduleRemoval({ room, player }: Seat): void {
    player.removal = setTimeout(
      () => this.removePlayer(room, player),
      OFFLINE_GRACE_MS,
    );
  }

  // Bỏ hẳn một chỗ (chỉ xảy ra ngoài ván). Chủ phòng đi thì chuyển quyền.
  private removePlayer(room: Room, player: Player): void {
    if (player.removal) clearTimeout(player.removal);
    room.players.delete(player.token);
    if (room.players.size === 0) {
      this.destroy(room);
      return;
    }
    if (room.hostToken === player.token) {
      const others = Array.from(room.players.values());
      room.hostToken = (others.find((p) => p.socketId) ?? others[0]).token;
    }
    this.watchEmpty(room);
    this.emit('changed', room.code);
  }

  // Không còn ai kết nối thì hẹn xóa phòng; có người quay lại thì hủy hẹn.
  private watchEmpty(room: Room): void {
    if (room.expiry) clearTimeout(room.expiry);
    room.expiry = null;
    if (this.playerIds(room.code).length === 0) {
      room.expiry = setTimeout(() => this.destroy(room), OFFLINE_GRACE_MS);
    }
  }

  private startDrawing(room: Room): void {
    room.timer = setInterval(() => this.tick(room.code), this.drawIntervalMs);
  }

  private stopDrawing(room: Room): void {
    if (room.timer) clearInterval(room.timer);
    room.timer = null;
  }

  private tick(code: string): void {
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing') return;
    const n = room.caller.draw();
    // Hết số thì kết thúc ở nhịp kế tiếp, để còn kịp Kinh với số cuối cùng.
    if (n === null) {
      this.finish(room, 'Đã quay hết 90 số, không ai kinh.');
      return;
    }
    room.notes = [`Số ${n}`];
    this.emit('changed', code);
  }

  // Kết thúc ván nhưng giữ phòng. Ai đang rớt mạng được giữ chỗ thêm một lúc.
  private finish(room: Room, note: string): void {
    this.stopDrawing(room);
    room.paused = false;
    room.status = 'finished';
    room.notes = [note];
    for (const player of room.players.values()) {
      if (!player.socketId) this.scheduleRemoval({ room, player });
    }
    this.emit('changed', room.code);
  }

  private destroy(room: Room): void {
    this.stopDrawing(room);
    if (room.expiry) clearTimeout(room.expiry);
    room.expiry = null;
    for (const player of room.players.values()) {
      if (player.removal) clearTimeout(player.removal);
      if (player.socketId) this.seats.delete(player.socketId);
    }
    this.rooms.delete(room.code);
  }

  private seatOf(socketId: string): Seat {
    const seat = this.seats.get(socketId);
    if (!seat) throw new NotFoundException('Bạn chưa vào phòng nào');
    return seat;
  }

  // Thao tác chỉ chủ phòng được làm, ở đúng giai đoạn của phòng.
  private hostSeat(socketId: string, status: RoomStatus): Seat {
    const seat = this.seatOf(socketId);
    if (seat.room.hostToken !== seat.player.token) {
      throw new BadRequestException('Chỉ chủ phòng mới làm được việc này');
    }
    if (seat.room.status !== status) {
      throw new BadRequestException(
        status === 'finished' ? 'Ván chưa kết thúc' : 'Ván đã bắt đầu',
      );
    }
    return seat;
  }

  private playingSeat(socketId: string): Seat {
    const seat = this.seatOf(socketId);
    if (seat.room.status !== 'playing') {
      throw new BadRequestException('Ván chưa bắt đầu hoặc đã kết thúc');
    }
    return seat;
  }
}
