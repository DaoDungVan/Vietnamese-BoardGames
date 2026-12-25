// Chỗ ngồi và vòng đời phòng: tạo, vào, vào lại, rời, rớt mạng, xóa.
// Phát 'changed' (mã phòng) khi cả phòng cần trạng thái mới,
// 'acted' (socket.id) sau một thao tác của người đó,
// 'closed' (danh sách socket.id) khi phòng bị đóng.
// 'offline' / 'online' (phòng, người) và 'destroyed' (phòng) cho Bầu Cua, Xì Dách.
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter } from 'events';
import { EVENT_CODE } from '../shared/event';
import type { GameKind } from '../shared/games';
import type { RoomStatus, RoomView } from '../shared/protocol';
import type { Rng } from './loto.logic';
import { createEventState, isLocked } from './room.event';
import {
  cleanName,
  createPlayer,
  createRoomState,
  newCode,
  Player,
  Room,
  toView,
} from './room.model';
import { forgetPlayer, isHeld } from './table/hold';

export const DRAW_INTERVAL_MS = Symbol('DRAW_INTERVAL_MS');
export const RNG = Symbol('RNG');
// Thời gian giữ chỗ khi không trong ván, và giữ phòng khi không còn ai kết nối.
export const OFFLINE_GRACE_MS = 5 * 60 * 1000;

export interface Seat {
  room: Room;
  player: Player;
}

// Phòng thường chỉ bị xóa khi không còn ai (hoặc không ai kết nối quá lâu). Phòng
// event giữ đến khi chủ event đóng. Phòng đã khóa thì chỉ người cũ vào lại được.
@Injectable()
export class RoomLobby extends EventEmitter {
  protected readonly rooms = new Map<string, Room>();
  // socket.id -> chỗ ngồi hiện tại.
  protected readonly seats = new Map<string, Seat>();

  constructor(
    @Inject(DRAW_INTERVAL_MS) protected readonly drawIntervalMs: number,
    @Inject(RNG) protected readonly rng: Rng,
  ) {
    super();
  }

  // Cho giám sát: số phòng đang mở và số người đang nối vào phòng.
  stats(): { rooms: number; players: number } {
    return { rooms: this.rooms.size, players: this.seats.size };
  }

  // Nguồn ngẫu nhiên dùng chung cho mọi trò.
  readonly random = (): number => this.rng();

  createRoom(
    socketId: string,
    rawName: string,
    avatar?: string,
    game: GameKind = 'loto',
  ): string {
    const name = cleanName(rawName);
    this.leave(socketId);
    const room = createRoomState(newCode(this.rooms), this.rng, game);
    this.rooms.set(room.code, room);
    room.hostToken = this.addPlayer(room, socketId, name, avatar).token;
    this.emit('changed', room.code);
    return room.code;
  }

  // Mở event, hoặc lấy lại quyền chủ phòng event (kể cả từ máy khác).
  // Người gọi phải được xác nhận là chủ event trước. Trả về socket cũ nếu bị thay.
  openEvent(socketId: string, rawName: string, avatar?: string): string | null {
    const name = cleanName(rawName);
    let room = this.rooms.get(EVENT_CODE);
    if (!room) {
      this.leave(socketId);
      room = createRoomState(EVENT_CODE, this.rng);
      room.event = createEventState();
      this.rooms.set(room.code, room);
    }
    const host = room.players.get(room.hostToken);
    if (host) return this.resume(socketId, room.code, host.token);

    const seat = this.seats.get(socketId);
    if (seat?.room === room) {
      room.hostToken = seat.player.token;
    } else {
      if (isLocked(room)) {
        throw new BadRequestException('Event đã bắt đầu, không thêm người được.');
      }
      this.leave(socketId);
      room.hostToken = this.addPlayer(room, socketId, name, avatar).token;
    }
    this.emit('changed', room.code);
    return null;
  }

  // Người chơi nhập mã và tên để vào phòng, không cần đăng nhập.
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
    if (isLocked(room)) {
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
      this.emit('online', room, player);
    }
    this.emit('changed', room.code);
    return previous === socketId ? null : previous;
  }

  // Bấm "Rời phòng". Đang trong ván thì giữ chỗ để vào lại, không thì bỏ.
  leave(socketId: string): void {
    const seat = this.seats.get(socketId);
    if (!seat) return;
    this.seats.delete(socketId);
    if (isHeld(seat.room, seat.player)) this.goOffline(seat);
    else this.removePlayer(seat.room, seat.player);
  }

  // Mất kết nối (tắt màn hình, rớt mạng, tải lại trang): giữ chỗ.
  disconnect(socketId: string): void {
    const seat = this.seats.get(socketId);
    if (!seat) return;
    this.seats.delete(socketId);
    if (!isHeld(seat.room, seat.player)) this.scheduleRemoval(seat);
    this.goOffline(seat);
  }

  codeOf(socketId: string): string | null {
    return this.seats.get(socketId)?.room.code ?? null;
  }

  has(code: string): boolean {
    return this.rooms.has(code);
  }

  gameOf(code: string): GameKind | null {
    return this.rooms.get(code)?.game ?? null;
  }

  status(code: string): RoomStatus | null {
    return this.rooms.get(code)?.status ?? null;
  }

  locked(code: string): boolean {
    const room = this.rooms.get(code);
    return room ? isLocked(room) : false;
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

  // Ván vừa xong: người đang rớt mạng được giữ chỗ thêm một lúc rồi mới bỏ.
  releaseOffline(room: Room): void {
    if (room.event?.started) return;
    for (const player of room.players.values()) {
      if (!player.socketId) this.scheduleRemoval({ room, player });
    }
  }

  protected scheduleRemoval({ room, player }: Seat): void {
    if (player.removal) clearTimeout(player.removal);
    player.removal = setTimeout(() => {
      // Ván mới đã giữ chỗ này trong lúc chờ thì chưa bỏ.
      if (!isHeld(room, player)) this.removePlayer(room, player);
    }, OFFLINE_GRACE_MS);
  }

  protected stopDrawing(room: Room): void {
    if (room.timer) clearInterval(room.timer);
    room.timer = null;
  }

  protected destroy(room: Room): void {
    this.stopDrawing(room);
    if (room.expiry) clearTimeout(room.expiry);
    room.expiry = null;
    for (const player of room.players.values()) {
      if (player.removal) clearTimeout(player.removal);
      if (player.socketId) this.seats.delete(player.socketId);
    }
    this.rooms.delete(room.code);
    this.emit('destroyed', room);
  }

  seatOf(socketId: string): Seat {
    const seat = this.seats.get(socketId);
    if (!seat) throw new NotFoundException('Bạn chưa vào phòng nào');
    return seat;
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
    this.emit('offline', room, player);
    this.emit('changed', room.code);
  }

  // Bỏ hẳn một chỗ (chỉ xảy ra khi phòng không khóa). Chủ phòng thường đi thì chuyển
  // quyền; phòng event thì bỏ trống, chỉ chủ event lấy lại được.
  private removePlayer(room: Room, player: Player): void {
    if (player.removal) clearTimeout(player.removal);
    room.players.delete(player.token);
    forgetPlayer(room, player.token);
    if (room.players.size === 0 && !room.event) {
      this.destroy(room);
      return;
    }
    if (room.hostToken === player.token) {
      const others = Array.from(room.players.values());
      room.hostToken = room.event
        ? ''
        : (others.find((p) => p.socketId) ?? others[0]).token;
    }
    this.watchEmpty(room);
    this.emit('changed', room.code);
  }

  // Không còn ai kết nối thì hẹn xóa phòng; có người quay lại thì hủy hẹn.
  private watchEmpty(room: Room): void {
    if (room.expiry) clearTimeout(room.expiry);
    room.expiry = null;
    if (!room.event && this.playerIds(room.code).length === 0) {
      room.expiry = setTimeout(() => this.destroy(room), OFFLINE_GRACE_MS);
    }
  }
}
