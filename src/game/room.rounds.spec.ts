import { BadRequestException, NotFoundException } from '@nestjs/common';
import { allNumbers, rowNumbers } from './loto.logic';
import { OFFLINE_GRACE_MS, RoomService, SINGLE_SHEET_MS } from './room.service';
import { secureRandom } from './secure-random';

const INTERVAL = 10000;

function twoPlayers() {
  const svc = new RoomService(INTERVAL, secureRandom);
  const code = svc.createRoom('host', 'An');
  svc.joinRoom('guest', code, 'Bình');
  return { svc, code };
}

// Chơi tới khi quay hết số (không ai kinh).
function playToEnd(svc: RoomService): void {
  svc.startGame('host');
  jest.advanceTimersByTime(INTERVAL * 91);
}

describe('số tờ của ván', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('mặc định 2 tờ; chỉ chủ phòng đổi được và chỉ trước khi bắt đầu', () => {
    const { svc } = twoPlayers();
    expect(svc.viewFor('guest')!.sheetCount).toBe(2);
    expect(() => svc.setSheetCount('guest', 1)).toThrow(BadRequestException);
    svc.setSheetCount('host', 1);
    expect(svc.viewFor('guest')!.sheetCount).toBe(1);
    svc.startGame('host');
    expect(() => svc.setSheetCount('host', 2)).toThrow(BadRequestException);
  });

  it('ván 1 tờ: người chơi chọn tờ, ai chưa chọn thì chơi tờ 1', () => {
    const { svc } = twoPlayers();
    svc.setSheetCount('host', 1);
    svc.chooseSheet('guest', 0);
    svc.chooseSheet('guest', 1);
    expect(svc.viewFor('host')!.players.map((p) => p.chosen)).toEqual([false, true]);
    svc.startGame('host');
    expect(svc.viewFor('host')!.chosen).toBe(0);
    expect(svc.viewFor('guest')!.chosen).toBe(1);
  });

  it('không chọn tờ sau khi bắt đầu, cũng không chọn trong ván 2 tờ', () => {
    const { svc } = twoPlayers();
    expect(() => svc.chooseSheet('guest', 1)).toThrow(BadRequestException);
    svc.setSheetCount('host', 1);
    svc.startGame('host');
    expect(() => svc.chooseSheet('guest', 1)).toThrow(BadRequestException);
  });

  it('ván 1 tờ ra số mỗi 6 giây, ván 2 tờ vẫn 10 giây', () => {
    const drawnAfter = (count: 1 | 2, ms: number): number => {
      const { svc } = twoPlayers();
      svc.setSheetCount('host', count);
      svc.startGame('host');
      jest.advanceTimersByTime(ms);
      return svc.viewFor('guest')!.history.length;
    };
    expect(SINGLE_SHEET_MS).toBe(6000);
    expect(drawnAfter(1, 5999)).toBe(0);
    expect(drawnAfter(1, 6000)).toBe(1);
    expect(drawnAfter(1, 30000)).toBe(5);
    expect(drawnAfter(2, 9999)).toBe(0);
    expect(drawnAfter(2, 30000)).toBe(3);
  });

  it('tờ bị khóa thì không đánh được, kinh chỉ tính trên tờ đã chọn', () => {
    const { svc } = twoPlayers();
    svc.setSheetCount('host', 1);
    svc.chooseSheet('guest', 1);
    svc.startGame('host');
    const [locked, open] = svc.viewFor('guest')!.sheets;
    expect(() => svc.mark('guest', allNumbers(locked.rows)[0])).toThrow(
      BadRequestException,
    );

    const row = rowNumbers(open.rows, 2);
    while (!row.every((n) => svc.viewFor('guest')!.history.includes(n))) {
      jest.advanceTimersByTime(INTERVAL);
    }
    row.forEach((n) => svc.mark('guest', n));
    expect(svc.claimKinh('guest')).toBe('Bạn KINH!');
    expect(svc.viewFor('host')!.notes[0]).toContain('Tờ 2, hàng 3');
  });
});

describe('chơi tiếp trong cùng phòng', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('chỉ chủ phòng bấm được, và chỉ khi ván đã kết thúc', () => {
    const { svc } = twoPlayers();
    expect(() => svc.playAgain('host')).toThrow(BadRequestException);
    playToEnd(svc);
    expect(() => svc.playAgain('guest')).toThrow(BadRequestException);
    expect(() => svc.startGame('host')).toThrow(BadRequestException);
  });

  it('giữ mã phòng, phát tờ mới, xóa dấu và số cũ', () => {
    const { svc, code } = twoPlayers();
    svc.setSheetCount('host', 1);
    svc.chooseSheet('guest', 1);
    svc.startGame('host');
    jest.advanceTimersByTime(INTERVAL);
    const chosenNumber = allNumbers(svc.viewFor('guest')!.sheets[1].rows)[0];
    svc.mark('guest', chosenNumber);
    const before = svc.viewFor('guest')!;
    jest.advanceTimersByTime(INTERVAL * 91);

    svc.playAgain('host');
    const after = svc.viewFor('guest')!;
    expect(after.code).toBe(code);
    expect(after.token).toBe(before.token);
    expect(after.status).toBe('waiting');
    expect(after.round).toBe(before.round + 1);
    expect(after.sheetCount).toBe(1);
    expect(after.chosen).toBeNull();
    expect(after.marks).toEqual([]);
    expect(after.history).toEqual([]);
    expect(after.winner).toBeNull();
    expect(after.sheets.map((s) => s.rows)).not.toEqual(
      before.sheets.map((s) => s.rows),
    );

    svc.startGame('host');
    jest.advanceTimersByTime(SINGLE_SHEET_MS * 3);
    expect(svc.viewFor('guest')!.history).toHaveLength(3);
  });

  it('giữa hai ván người mới vào được, vào ván mới thì lại khóa', () => {
    const { svc, code } = twoPlayers();
    playToEnd(svc);
    svc.joinRoom('late', code, 'Dũng');
    svc.playAgain('host');
    expect(svc.viewFor('late')!.players).toHaveLength(3);
    svc.startGame('host');
    expect(() => svc.joinRoom('later', code, 'Em')).toThrow(BadRequestException);
  });

  it('người rớt mạng trong ván vào lại ván sau cũng nhận tờ mới', () => {
    const { svc, code } = twoPlayers();
    const token = svc.viewFor('guest')!.token;
    const old = svc.viewFor('guest')!.sheets;
    svc.startGame('host');
    svc.disconnect('guest');
    jest.advanceTimersByTime(INTERVAL * 91);
    svc.playAgain('host');
    svc.resume('back', code, token);
    expect(svc.viewFor('back')!.sheets).not.toEqual(old);
    expect(svc.viewFor('back')!.status).toBe('waiting');
  });

  it('sau ván, ai rớt mạng quá hạn thì bị bỏ chỗ; chủ phòng rời thì chuyển quyền', () => {
    const { svc, code } = twoPlayers();
    const token = svc.viewFor('guest')!.token;
    svc.startGame('host');
    svc.disconnect('guest');
    jest.advanceTimersByTime(INTERVAL * 91);
    jest.advanceTimersByTime(OFFLINE_GRACE_MS);
    expect(svc.viewFor('host')!.players).toHaveLength(1);
    expect(() => svc.resume('back', code, token)).toThrow(NotFoundException);

    svc.joinRoom('friend', code, 'Chi');
    svc.leave('host');
    expect(svc.viewFor('friend')!.isHost).toBe(true);
    svc.playAgain('friend');
    expect(svc.viewFor('friend')!.status).toBe('waiting');
  });

  it('mọi người rời sau ván thì phòng bị xóa, không còn hẹn giờ nào', () => {
    const { svc, code } = twoPlayers();
    playToEnd(svc);
    svc.leave('guest');
    svc.leave('host');
    expect(svc.has(code)).toBe(false);
    expect(jest.getTimerCount()).toBe(0);
  });
});
