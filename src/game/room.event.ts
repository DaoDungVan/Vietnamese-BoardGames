// Luật event đặc biệt: ai đủ hàng thì bị Kinh (phải mời), người cuối cùng được uống free.
import type { EventMode, EventView } from '../shared/protocol';
import { findCompleteRow } from './loto.logic';
import type { Player, Room } from './room.model';
import { activeSheets } from './room.rules';

export interface EventState {
  // 'single': một ván, loại dần. 'rounds': có người Kinh là hết ván.
  mode: EventMode;
  // Đã bắt đầu thì chốt danh sách, giữ mọi chỗ đến khi mở event mới.
  started: boolean;
  champion: string | null;
  // Những người vừa bị Kinh, và số đợt bị Kinh (để trình duyệt biết có đợt mới).
  lastOut: string[];
  outWave: number;
}

export function createEventState(mode: EventMode = 'single'): EventState {
  return { mode, started: false, champion: null, lastOut: [], outWave: 0 };
}

// Phòng không nhận người mới: đang quay số, hoặc event đã chốt danh sách.
export function isLocked(room: Room): boolean {
  return room.status === 'playing' || Boolean(room.event?.started);
}

const contenders = (room: Room): Player[] =>
  Array.from(room.players.values()).filter((p) => !p.out);

// Chỉ xét số đã gọi, không xét dấu: cố tình không đánh hay không bấm cũng bị Kinh.
function hasRow(room: Room, player: Player): boolean {
  const tickets = activeSheets(room, player).map((i) => player.sheets[i].rows);
  return findCompleteRow(tickets, (n) => room.caller.isCalled(n)) !== null;
}

export interface Verdict {
  endRound: boolean;
  note: string;
}

// Gọi sau mỗi số. null: chưa ai đủ hàng.
export function judgeDraw(room: Room, event: EventState): Verdict | null {
  const alive = contenders(room);
  const caught = alive.filter((p) => hasRow(room, p));
  if (!caught.length) return null;

  // Tất cả người còn lại đủ hàng cùng lúc thì không còn ai được free: chơi lại.
  if (caught.length === alive.length) {
    return {
      endRound: true,
      note: 'Những người còn lại đủ hàng cùng lúc, ván này không tính.',
    };
  }

  for (const player of caught) player.out = true;
  event.lastOut = caught.map((p) => p.name);
  event.outWave++;

  const left = alive.filter((p) => !p.out);
  if (left.length === 1) {
    event.champion = left[0].name;
    return { endRound: true, note: `${left[0].name} được uống free!` };
  }
  return {
    endRound: event.mode === 'rounds',
    note: `${event.lastOut.join(', ')} đã Kinh. Còn ${left.length} người.`,
  };
}

// Event mới trong cùng phòng: mọi người vào lại cuộc, người mới được vào.
export function resetEvent(room: Room, event: EventState): void {
  room.event = createEventState(event.mode);
  for (const player of room.players.values()) player.out = false;
}

export function eventView(room: Room, player: Player): EventView | null {
  const event = room.event;
  if (!event) return null;
  return {
    mode: event.mode,
    started: event.started,
    out: player.out,
    alive: contenders(room).length,
    champion: event.champion,
    lastOut: [...event.lastOut],
    outWave: event.outWave,
  };
}
