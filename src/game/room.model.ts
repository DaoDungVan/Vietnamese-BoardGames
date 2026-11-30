// Dữ liệu của một phòng và các hàm thuần thao tác trên dữ liệu đó.
import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type {
  RoomStatus,
  RoomView,
  Sheet,
  SheetColor,
} from '../shared/protocol';
import { createSheetPair, NumberCaller, Rng } from './loto.logic';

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
  // null khi đang mất kết nối.
  socketId: string | null;
  name: string;
  sheets: Sheet[];
  marks: Set<number>;
  // Hẹn giờ bỏ chỗ nếu mất kết nối quá lâu lúc đang chờ.
  removal: NodeJS.Timeout | null;
}

export interface Room {
  code: string;
  hostToken: string;
  status: RoomStatus;
  // Khóa là token, giữ nguyên khi người chơi đổi kết nối.
  players: Map<string, Player>;
  caller: NumberCaller;
  winner: string | null;
  notes: string[];
  timer: NodeJS.Timeout | null;
  // Hẹn giờ xóa phòng khi không còn ai kết nối.
  expiry: NodeJS.Timeout | null;
}

export function cleanName(raw: string): string {
  const name = String(raw ?? '').trim().slice(0, NAME_MAX);
  if (!name) throw new BadRequestException('Vui lòng nhập tên');
  return name;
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
): Player {
  return {
    token: randomUUID(),
    socketId,
    name: uniqueName(room, name),
    sheets: newSheets(rng),
    marks: new Set<number>(),
    removal: null,
  };
}

export function toView(room: Room, player: Player): RoomView {
  const history = room.caller.history();
  return {
    code: room.code,
    token: player.token,
    status: room.status,
    isHost: room.hostToken === player.token,
    you: player.name,
    players: Array.from(room.players.values(), (p) => ({
      name: p.name,
      isHost: p.token === room.hostToken,
      online: p.socketId !== null,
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
