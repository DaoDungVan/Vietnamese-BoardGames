// Dữ liệu của một phòng và các hàm thuần thao tác trên dữ liệu đó.
import { BadRequestException } from '@nestjs/common';
import { randomInt, randomUUID } from 'crypto';
import type {
  RoomStatus,
  RoomView,
  Sheet,
  SheetColor,
  SheetCount,
} from '../shared/protocol';
import { isAvatarUrl } from '../shared/avatar';
import type { GameKind } from '../shared/games';
import { createSheetPair, NumberCaller, Rng } from './loto.logic';
import { EventState, eventView } from './room.event';
import { canPause } from './room.pause';
import { BauCuaState, createBauCua } from './table/baucua.round';
import { roundActive } from './table/hold';
import { tableView } from './table/table.view';
import { createXiDach, XiDachState } from './table/xidach.round';

const NAME_MAX = 20;
export const SHEET_COLORS: readonly SheetColor[] = [
  'blue',
  'pink',
  'yellow',
  'green',
  'orange',
  'purple',
];

export interface Player {
  // Mã bí mật, chỉ gửi cho chính người đó, dùng để vào lại đúng chỗ.
  token: string;
  // Mã công khai, người khác thấy được.
  id: string;
  // null khi đang mất kết nối.
  socketId: string | null;
  name: string;
  avatar?: string;
  sheets: Sheet[];
  // Tờ đã chọn khi ván chơi 1 tờ.
  chosen: number | null;
  marks: Set<number>;
  // Đã bị Kinh trong event.
  out: boolean;
  // Hẹn giờ bỏ chỗ nếu mất kết nối quá lâu khi không trong ván.
  removal: NodeJS.Timeout | null;
}

export interface Room {
  code: string;
  hostToken: string;
  game: GameKind;
  // Token của người đang làm cái (Bầu Cua, Xì Dách); rỗng khi chưa ai nhận.
  cai: string;
  bauCua: BauCuaState;
  xiDach: XiDachState;
  // Chỉ dùng cho lô tô.
  status: RoomStatus;
  // Chỉ có ý nghĩa khi đang trong ván.
  paused: boolean;
  round: number;
  sheetCount: SheetCount;
  // Khóa là token, giữ nguyên khi người chơi đổi kết nối.
  players: Map<string, Player>;
  caller: NumberCaller;
  winner: string | null;
  notes: string[];
  // null ở phòng thường.
  event: EventState | null;
  timer: NodeJS.Timeout | null;
  // Hẹn giờ xóa phòng khi không còn ai kết nối.
  expiry: NodeJS.Timeout | null;
}

export function cleanName(raw: string): string {
  const name = String(raw ?? '').trim().slice(0, NAME_MAX);
  if (!name) throw new BadRequestException('Vui lòng nhập tên');
  return name;
}

// Mã PIN 6 số, không trùng phòng đang mở.
export function newCode(taken: ReadonlyMap<string, unknown>): string {
  for (;;) {
    const code = String(randomInt(100000, 1000000));
    if (!taken.has(code)) return code;
  }
}

export function createRoomState(code: string, rng: Rng, game: GameKind = 'loto'): Room {
  return {
    code,
    hostToken: '',
    game,
    cai: '',
    bauCua: createBauCua(),
    xiDach: createXiDach(),
    status: 'waiting',
    paused: false,
    round: 1,
    sheetCount: 2,
    players: new Map(),
    caller: new NumberCaller(rng),
    winner: null,
    notes: [],
    event: null,
    timer: null,
    expiry: null,
  };
}

// Trùng tên thì thêm số, để khi báo người kinh không nhầm người.
function uniqueName(room: Room, name: string): string {
  const taken = new Set(Array.from(room.players.values(), (p) => p.name));
  let candidate = name;
  for (let i = 2; taken.has(candidate); i++) candidate = `${name} ${i}`;
  return candidate;
}

// Mỗi người nhận một cặp tờ dò cùng màu (màu ngẫu nhiên), số trên hai tờ khác nhau.
function newSheets(rng: Rng): Sheet[] {
  const color = SHEET_COLORS[Math.floor(rng() * SHEET_COLORS.length)];
  return createSheetPair(rng).map((rows) => ({ color, rows }));
}

export function createPlayer(
  room: Room,
  socketId: string,
  name: string,
  rng: Rng,
  avatar?: string,
): Player {
  return {
    token: randomUUID(),
    id: randomUUID().slice(0, 12),
    socketId,
    name: uniqueName(room, name),
    avatar: isAvatarUrl(avatar) ? avatar : undefined,
    sheets: newSheets(rng),
    chosen: null,
    marks: new Set<number>(),
    out: false,
    removal: null,
  };
}

// Ván mới trong cùng phòng: xáo lại số, phát tờ mới cho tất cả, xóa mọi dấu.
export function dealNewRound(room: Room, rng: Rng): void {
  room.round++;
  room.status = 'waiting';
  room.caller = new NumberCaller(rng);
  room.winner = null;
  room.notes = [];
  for (const player of room.players.values()) {
    player.sheets = newSheets(rng);
    player.chosen = null;
    player.marks = new Set<number>();
  }
}

export function toView(room: Room, player: Player): RoomView {
  const history = room.caller.history();
  return {
    code: room.code,
    game: room.game,
    canSwitch: room.hostToken === player.token && !room.event && !roundActive(room),
    table: tableView(room, player),
    token: player.token,
    status: room.status,
    paused: room.paused,
    canPause: canPause(room, player),
    round: room.round,
    sheetCount: room.sheetCount,
    chosen: player.chosen,
    isHost: room.hostToken === player.token,
    you: player.name,
    players: Array.from(room.players.values(), (p) => ({
      id: p.id,
      name: p.name,
      isCai: p.token === room.cai,
      out: p.out,
      isHost: p.token === room.hostToken,
      online: p.socketId !== null,
      chosen: p.chosen !== null,
      avatar: p.avatar,
    })),
    sheets: player.sheets,
    marks: [...player.marks].sort((a, b) => a - b),
    history,
    latest: history.length ? history[history.length - 1] : null,
    remaining: room.caller.remaining(),
    winner: room.winner,
    notes: [...room.notes],
    event: eventView(room, player),
  };
}
