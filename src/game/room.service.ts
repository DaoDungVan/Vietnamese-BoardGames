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
  createSheetPair,
  findCompleteRow,
  NumberCaller,
  Rng,
  rowNumbers,
} from './loto.logic';
import type { RoomStatus, RoomView, Sheet, SheetColor } from '../shared/protocol';

export const DRAW_INTERVAL_MS = Symbol('DRAW_INTERVAL_MS');
export const RNG = Symbol('RNG');

const NAME_MAX = 20;
export const SHEET_COLORS: readonly SheetColor[] = [
  'blue',
  'pink',
  'yellow',
  'green',
  'orange',
  'purple',
];

interface Player {
  id: string;
  name: string;
  sheets: Sheet[];
  marks: Set<number>;
}

interface Room {
  code: string;
  hostId: string;
  status: RoomStatus;
  players: Map<string, Player>;
  caller: NumberCaller;
  winner: string | null;
  notes: string[];
  timer: NodeJS.Timeout | null;
}

// Phòng chỉ tồn tại khi đang dùng: ván kết thúc hoặc không còn ai thì bị xóa.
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
    // Đã ở trong phòng này rồi: chỉ gửi lại trạng thái, giữ nguyên tờ dò.
    if (this.playerRoom.get(playerId) === room.code) {
      this.emit('changed', room.code);
      return;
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

  // Người chơi tự đánh trên tờ dò: bấm số nào cũng được, bấm lần nữa để bỏ.
  // Hệ thống không đánh hộ; đúng hay sai chỉ được kiểm tra khi bấm Kinh.
  mark(playerId: string, n: number): void {
    const { room, player } = this.playingContext(playerId);
    if (!player.sheets.some((sheet) => allNumbers(sheet.rows).includes(n))) {
      throw new BadRequestException(`Số ${n} không có trên tờ dò của bạn`);
    }
    if (player.marks.has(n)) player.marks.delete(n);
    else player.marks.add(n);
    this.emit('changed', room.code);
  }

  // Trả về thông báo riêng cho người bấm Kinh. Đủ 5 số một hàng ngang là kinh,
  // người kinh đầu tiên thắng.
  claimKinh(playerId: string): string {
    const { room, player } = this.playingContext(playerId);
    const tickets = player.sheets.map((sheet) => sheet.rows);
    const found = findCompleteRow(tickets, this.playerHit(room, player));
    if (!found) {
      return findCompleteRow(tickets, (n) => player.marks.has(n))
        ? 'Kinh chưa đúng: hàng bạn đánh còn số chưa được gọi.'
        : 'Chưa có hàng nào đủ 5 số đã đánh dấu.';
    }
    const numbers = rowNumbers(tickets[found.sheet], found.row).join(' - ');
    room.winner = player.name;
    this.finish(
      room,
      player.name + ' KINH! Tờ ' + (found.sheet + 1) + ', hàng ' + (found.row + 1) + ': ' + numbers,
    );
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
      this.destroy(room);
      return;
    }
    if (room.hostId === playerId) {
      room.hostId = room.players.keys().next().value as string;
    }
    this.emit('changed', code);
  }

  has(code: string): boolean {
    return this.rooms.has(code);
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
      sheets: player.sheets,
      marks: [...player.marks].sort((a, b) => a - b),
      history,
      latest: history.length ? history[history.length - 1] : null,
      remaining: room.caller.remaining(),
      winner: room.winner,
      notes: [...room.notes],
    };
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
    room.timer = null;
    for (const playerId of room.players.keys()) {
      this.playerRoom.delete(playerId);
    }
    this.rooms.delete(room.code);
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
      name: this.uniqueName(room, name),
      sheets: this.newSheets(),
      marks: new Set<number>(),
    });
    this.playerRoom.set(playerId, room.code);
  }

  // Mỗi người nhận 2 tờ dò. Màu mỗi tờ chọn ngẫu nhiên, có thể trùng; số luôn khác.
  private newSheets(): Sheet[] {
    return createSheetPair(this.rng).map((rows) => ({
      color: SHEET_COLORS[Math.floor(this.rng() * SHEET_COLORS.length)],
      rows,
    }));
  }

  // Trùng tên thì thêm số, để khi báo người kinh không nhầm người.
  private uniqueName(room: Room, name: string): string {
    const taken = new Set(Array.from(room.players.values(), (p) => p.name));
    let candidate = name;
    for (let i = 2; taken.has(candidate); i++) candidate = name + ' ' + i;
    return candidate;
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
