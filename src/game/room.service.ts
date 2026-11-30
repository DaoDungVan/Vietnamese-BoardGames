import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'crypto';
import { EventEmitter } from 'events';
import type { RoomStatus, RoomView } from '../shared/protocol';
import {
  allNumbers,
  findCompleteRow,
  NumberCaller,
  Rng,
  rowNumbers,
} from './loto.logic';
import { cleanName, createPlayer, Player, Room, toView } from './room.model';

export const DRAW_INTERVAL_MS = Symbol('DRAW_INTERVAL_MS');
export const RNG = Symbol('RNG');
// Thời gian giữ chỗ lúc đang chờ, và giữ phòng khi không còn ai kết nối.
export const OFFLINE_GRACE_MS = 5 * 60 * 1000;

interface Seat {
  room: Room;
  player: Player;
}

// Phòng chỉ tồn tại khi đang dùng: ván kết thúc, hoặc không còn ai kết nối quá lâu,
// thì bị xóa. Ván đã bắt đầu thì khóa phòng, chỉ người đang chơi vào lại được.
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

  createRoom(socketId: string, rawName: string): string {
    const name = cleanName(rawName);
    this.leave(socketId);
    const room: Room = {
      code: this.newCode(),
      hostToken: '',
      status: 'waiting',
      players: new Map(),
      caller: new NumberCaller(this.rng),
      winner: null,
      notes: [],
      timer: null,
      expiry: null,
    };
    this.rooms.set(room.code, room);
    room.hostToken = this.addPlayer(room, socketId, name).token;
    this.emit('changed', room.code);
    return room.code;
  }

  // Người chơi nhập mã PIN và tên để vào phòng, không cần đăng nhập.
  joinRoom(socketId: string, rawCode: string, rawName: string): void {
    const name = cleanName(rawName);
    const room = this.rooms.get(String(rawCode ?? '').trim());
    if (!room) throw new NotFoundException('Không tìm thấy phòng với mã này');
    // Đã ở trong phòng này rồi: chỉ gửi lại trạng thái, giữ nguyên tờ dò.
    if (this.seats.get(socketId)?.room === room) {
      this.emit('changed', room.code);
      return;
    }
    // Không cho vào giữa ván: tờ mới có thể đã đủ hàng từ các số đã quay.
    if (room.status !== 'waiting') {
      throw new BadRequestException(
        'Ván đã bắt đầu nên không vào thêm được. Chỉ người đang chơi mới vào lại được.',
      );
    }
    this.leave(socketId);
    this.addPlayer(room, socketId, name);
    this.emit('changed', room.code);
  }

  // Vào lại đúng chỗ cũ (đúng tờ, đúng số đã đánh) bằng mã bí mật.
  // Trả về socket cũ nếu chỗ này đang mở ở kết nối khác.
  resume(socketId: string, code: string, token: string): string | null {
    const room = this.rooms.get(code);
    const player = room?.players.get(token);
    if (!room || !player) {
      throw new NotFoundException('Phòng đã kết thúc hoặc không còn chỗ của bạn.');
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

  startGame(socketId: string): void {
    const { room, player } = this.seatOf(socketId);
    if (room.hostToken !== player.token) {
      throw new BadRequestException('Chỉ chủ phòng mới bắt đầu được');
    }
    if (room.status !== 'waiting') {
      throw new BadRequestException('Ván đã bắt đầu');
    }
    room.status = 'playing';
    // Người đang tạm rớt mạng vẫn có chỗ trong ván.
    for (const other of room.players.values()) {
      if (other.removal) clearTimeout(other.removal);
      other.removal = null;
    }
    room.timer = setInterval(() => this.tick(room.code), this.drawIntervalMs);
    this.emit('changed', room.code);
  }

  // Người chơi tự đánh trên tờ dò: bấm số nào cũng được, bấm lần nữa để bỏ.
  // Hệ thống không đánh hộ; đúng hay sai chỉ được kiểm tra khi bấm Kinh.
  mark(socketId: string, n: number): void {
    const { room, player } = this.playingSeat(socketId);
    if (!player.sheets.some((sheet) => allNumbers(sheet.rows).includes(n))) {
      throw new BadRequestException(`Số ${n} không có trên tờ dò của bạn`);
    }
    if (player.marks.has(n)) player.marks.delete(n);
    else player.marks.add(n);
    this.emit('changed', room.code);
  }

  // Trả về thông báo riêng cho người bấm Kinh. Đủ 5 số một hàng ngang là kinh,
  // người kinh đầu tiên thắng.
  claimKinh(socketId: string): string {
    const { room, player } = this.playingSeat(socketId);
    const tickets = player.sheets.map((sheet) => sheet.rows);
    const hit = (n: number) => player.marks.has(n) && room.caller.isCalled(n);
    const found = findCompleteRow(tickets, hit);
    if (!found) {
      return findCompleteRow(tickets, (n) => player.marks.has(n))
        ? 'Kinh chưa đúng: hàng bạn đánh còn số chưa được gọi.'
        : 'Chưa có hàng nào đủ 5 số đã đánh dấu.';
    }
    const numbers = rowNumbers(tickets[found.sheet], found.row).join(' - ');
    room.winner = player.name;
    this.finish(
      room,
      `${player.name} KINH! Tờ ${found.sheet + 1}, hàng ${found.row + 1}: ${numbers}`,
    );
    return 'Bạn KINH!';
  }

  // Bấm "Rời phòng". Đang chờ: bỏ chỗ luôn. Đang chơi: giữ chỗ để vào lại đúng tờ.
  leave(socketId: string): void {
    const seat = this.seats.get(socketId);
    if (!seat) return;
    this.seats.delete(socketId);
    if (seat.room.status === 'waiting') this.removePlayer(seat.room, seat.player);
    else this.goOffline(seat);
  }

  // Mất kết nối (tắt màn hình, rớt mạng, tải lại trang): giữ chỗ.
  disconnect(socketId: string): void {
    const seat = this.seats.get(socketId);
    if (!seat) return;
    this.seats.delete(socketId);
    const { room, player } = seat;
    if (room.status === 'waiting') {
      player.removal = setTimeout(
        () => this.removePlayer(room, player),
        OFFLINE_GRACE_MS,
      );
    }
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

  private addPlayer(room: Room, socketId: string, name: string): Player {
    const player = createPlayer(room, socketId, name, this.rng);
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

  // Bỏ hẳn một chỗ (chỉ xảy ra lúc đang chờ). Chủ phòng đi thì chuyển quyền.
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

  // Gửi trạng thái cuối cho cả phòng rồi xóa phòng. Mã và link mời hết hiệu lực.
  private finish(room: Room, note: string): void {
    room.status = 'finished';
    room.notes = [note];
    this.emit('changed', room.code);
    this.destroy(room);
  }

  private destroy(room: Room): void {
    if (room.timer) clearInterval(room.timer);
    if (room.expiry) clearTimeout(room.expiry);
    room.timer = null;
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

  private playingSeat(socketId: string): Seat {
    const seat = this.seatOf(socketId);
    if (seat.room.status !== 'playing') {
      throw new BadRequestException('Ván chưa bắt đầu hoặc đã kết thúc');
    }
    return seat;
  }

  // Mã PIN 6 số, không trùng phòng đang mở.
  private newCode(): string {
    for (;;) {
      const code = String(randomInt(100000, 1000000));
      if (!this.rooms.has(code)) return code;
    }
  }
}
