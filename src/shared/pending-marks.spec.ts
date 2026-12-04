import { PendingMarks } from './pending-marks';

describe('đánh dấu hiện ngay khi chạm', () => {
  const shown = (pending: PendingMarks, server: number[]): number[] =>
    [...pending.shown(server)].sort((a, b) => a - b);

  it('chạm là hiện, chạm lại là bỏ, không đợi server', () => {
    const pending = new PendingMarks();
    pending.tap(7);
    expect(shown(pending, [3])).toEqual([3, 7]);
    pending.tap(3);
    expect(shown(pending, [3])).toEqual([7]);
  });

  it('chạm hai lần liền: trả lời từng lần vẫn không nhấp nháy', () => {
    const pending = new PendingMarks();
    pending.tap(7);
    pending.tap(7);
    expect(shown(pending, [])).toEqual([]);
    // Server mới xử lần đầu.
    pending.settle(7);
    expect(shown(pending, [7])).toEqual([]);
    pending.settle(7);
    expect(shown(pending, [])).toEqual([]);
  });

  it('bị từ chối hoặc mất mạng thì trở về đúng như server', () => {
    const pending = new PendingMarks();
    pending.tap(7);
    pending.settle(7);
    expect(shown(pending, [])).toEqual([]);
    pending.tap(8);
    pending.clear();
    pending.settle(8);
    expect(shown(pending, [1])).toEqual([1]);
  });
});
