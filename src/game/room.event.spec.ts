import { BadRequestException } from '@nestjs/common';
import { EVENT_CODE } from '../shared/event';
import type { EventMode, RoomView } from '../shared/protocol';
import { allNumbers, rowNumbers } from './loto.logic';
import { createEventState, judgeDraw } from './room.event';
import { createPlayer, createRoomState, Room } from './room.model';
import { OFFLINE_GRACE_MS, RoomService } from './room.service';
import { secureRandom } from './secure-random';

const INTERVAL = 10000;
const GUESTS = ['b', 'c', 'd'];

function openEvent(guests = GUESTS) {
  const svc = new RoomService(INTERVAL, secureRandom);
  svc.openEvent('host', 'Chủ');
  for (const id of guests) svc.joinRoom(id, EVENT_CODE, id.toUpperCase());
  return svc;
}

const view = (svc: RoomService, id = 'host'): RoomView => svc.viewFor(id)!;

// Chạy các ván tới khi có người được uống free (ván hòa thì chơi tiếp).
function playOut(svc: RoomService): number {
  let rounds = 0;
  while (!view(svc).event!.champion) {
    if (view(svc).status === 'finished') svc.playAgain('host');
    if (view(svc).status === 'waiting') {
      svc.startGame('host');
      rounds++;
    }
    jest.advanceTimersByTime(INTERVAL);
  }
  return rounds;
}

// Phòng dựng tay: chỉ những số trong `called` là đã gọi.
function tableOf(count: number, mode: EventMode, pickRows: number[]) {
  const room: Room = createRoomState(EVENT_CODE, secureRandom);
  room.event = createEventState(mode);
  room.sheetCount = 1;
  const players = Array.from({ length: count }, (_, i) => {
    const player = createPlayer(room, `s${i}`, `N${i}`, secureRandom);
    room.players.set(player.token, player);
    return player;
  });
  const called = new Set(pickRows.flatMap((i) => rowNumbers(players[i].sheets[0].rows, 0)));
  room.caller = { isCalled: (n: number) => called.has(n) } as Room['caller'];
  return { room, players };
}

describe('luật tự Kinh của event', () => {
  it('đủ hàng số đã gọi là bị Kinh dù không đánh và không bấm', () => {
    const { room, players } = tableOf(4, 'single', [1]);
    const verdict = judgeDraw(room, room.event!)!;
    expect(players[1].marks.size).toBe(0);
    expect(players[1].out).toBe(true);
    expect(room.event!.lastOut).toContain('N1');
    expect(verdict.endRound).toBe(false);
  });

  it('kiểu nhiều ván: có người bị Kinh là hết ván', () => {
    const { room } = tableOf(5, 'rounds', [0]);
    expect(judgeDraw(room, room.event!)!.endRound).toBe(true);
  });

  it('còn đúng một người thì người đó được uống free', () => {
    const { room } = tableOf(2, 'single', [0]);
    // Tờ của người kia có thể tình cờ cũng đủ hàng; khi đó là hòa.
    const verdict = judgeDraw(room, room.event!)!;
    expect(verdict.endRound).toBe(true);
    if (room.event!.champion) expect(room.event!.champion).toBe('N1');
  });

  it('mọi người còn lại đủ hàng cùng lúc thì không ai bị loại', () => {
    const { room, players } = tableOf(2, 'single', [0, 1]);
    const verdict = judgeDraw(room, room.event!)!;
    expect(verdict.endRound).toBe(true);
    expect(players.map((p) => p.out)).toEqual([false, false]);
    expect(room.event!.champion).toBeNull();
    expect(room.event!.outWave).toBe(0);
  });
});

describe('phòng event', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('mã là CHAGEE, cần ít nhất 2 người, chỉ chủ chọn kiểu trước khi bắt đầu', () => {
    const alone = openEvent([]);
    expect(view(alone).code).toBe(EVENT_CODE);
    expect(() => alone.startGame('host')).toThrow(BadRequestException);

    const svc = openEvent();
    expect(view(svc).event!.mode).toBe('single');
    expect(() => svc.setEventMode('b', 'rounds')).toThrow(BadRequestException);
    svc.setEventMode('host', 'rounds');
    svc.startGame('host');
    expect(() => svc.setEventMode('host', 'single')).toThrow(BadRequestException);
  });

  it.each<EventMode>(['single', 'rounds'])(
    'kiểu %s chơi tới khi còn đúng một người chưa Kinh',
    (mode) => {
      const svc = openEvent();
      svc.setEventMode('host', mode);
      const rounds = playOut(svc);
      const end = view(svc);
      expect(end.status).toBe('finished');
      expect(end.event!.alive).toBe(1);
      const paid = end.players.filter((p) => p.out).map((p) => p.name);
      expect(paid).toHaveLength(GUESTS.length);
      expect(paid).not.toContain(end.event!.champion);
      if (mode === 'rounds') expect(rounds).toBeGreaterThanOrEqual(1);
    },
  );

  it('đông người vẫn ra đúng một người', () => {
    const guests = Array.from({ length: 150 }, (_, i) => `k${i}`);
    const svc = openEvent(guests);
    playOut(svc);
    expect(view(svc).event!.alive).toBe(1);
  });

  it('đã bắt đầu thì không nhận người mới, kể cả giữa hai ván; chỗ cũ không bị bỏ', () => {
    const svc = openEvent();
    svc.setEventMode('host', 'rounds');
    svc.startGame('host');
    const token = view(svc, 'b').token;
    svc.disconnect('b');
    svc.leave('c');
    while (view(svc).status === 'playing') jest.advanceTimersByTime(INTERVAL);

    expect(() => svc.joinRoom('late', EVENT_CODE, 'Trễ')).toThrow(BadRequestException);
    jest.advanceTimersByTime(OFFLINE_GRACE_MS * 2);
    expect(view(svc).players).toHaveLength(4);
    svc.resume('b2', EVENT_CODE, token);
    expect(view(svc, 'b2').you).toBe('B');
  });

  it('không bấm Kinh được; người đã Kinh không đánh dấu được', () => {
    const svc = openEvent();
    svc.startGame('host');
    expect(() => svc.claimKinh('b')).toThrow(BadRequestException);
    while (!view(svc).event!.outWave && view(svc).status === 'playing') {
      jest.advanceTimersByTime(INTERVAL);
    }
    const out = ['b', 'c', 'd'].find((id) => view(svc, id).event!.out);
    if (out && view(svc).status === 'playing') {
      const n = allNumbers(view(svc, out).sheets[0].rows)[0];
      expect(() => svc.mark(out, n)).toThrow(BadRequestException);
    }
  });

  it('đánh dấu chỉ gửi lại cho người đó, không gửi cho cả phòng', () => {
    const svc = openEvent();
    svc.startGame('host');
    const room: string[] = [];
    const single: string[] = [];
    svc.on('changed', (code) => room.push(code));
    svc.on('player', (id) => single.push(id));
    svc.mark('b', allNumbers(view(svc, 'b').sheets[0].rows)[0]);
    expect(single).toEqual(['b']);
    expect(room).toEqual([]);
  });

  it('chơi event mới: mọi người vào lại cuộc và người mới vào được', () => {
    const svc = openEvent();
    playOut(svc);
    expect(() => svc.joinRoom('late', EVENT_CODE, 'Trễ')).toThrow(BadRequestException);
    svc.playAgain('host');
    const fresh = view(svc);
    expect(fresh.event).toMatchObject({ started: false, champion: null, alive: 4 });
    svc.joinRoom('late', EVENT_CODE, 'Trễ');
    expect(view(svc).players).toHaveLength(5);
  });

  it('phòng event không tự mất, chỉ chủ đóng được', () => {
    const svc = openEvent(['b']);
    expect(() => svc.closeEvent('b')).toThrow(BadRequestException);
    const closed: string[][] = [];
    svc.on('closed', (ids) => closed.push(ids));
    svc.closeEvent('host');
    expect(closed[0].sort()).toEqual(['b', 'host']);
    expect(svc.has(EVENT_CODE)).toBe(false);

    const kept = openEvent(['b']);
    kept.disconnect('host');
    kept.disconnect('b');
    jest.advanceTimersByTime(OFFLINE_GRACE_MS * 3);
    expect(kept.has(EVENT_CODE)).toBe(true);
  });

  it('chủ mở lại từ máy khác lấy lại quyền; người khác không được làm chủ thay', () => {
    const svc = openEvent();
    expect(svc.openEvent('phone', 'Chủ')).toBe('host');
    expect(view(svc, 'phone').isHost).toBe(true);

    svc.leave('phone');
    expect(view(svc, 'b').players.some((p) => p.isHost)).toBe(false);
    expect(() => svc.startGame('b')).toThrow(BadRequestException);
    svc.openEvent('again', 'Chủ');
    expect(view(svc, 'again').isHost).toBe(true);
  });
});
