import { broadcastGap, RoomBroadcast, SMALL_ROOM } from './room.broadcast';

describe('gom lượt gửi ở phòng đông', () => {
  let sent: string[];
  let size: number;
  let broadcast: RoomBroadcast;

  beforeEach(() => {
    jest.useFakeTimers({ now: 1_000_000 });
    sent = [];
    size = 300;
    broadcast = new RoomBroadcast(
      (code) => sent.push(code),
      () => size,
    );
  });

  afterEach(() => {
    broadcast.stop();
    jest.useRealTimers();
  });

  it('phòng nhỏ gửi ngay từng lần', () => {
    size = SMALL_ROOM;
    broadcast.request('a');
    broadcast.request('a');
    expect(sent).toEqual(['a', 'a']);
    expect(broadcast.pending('a')).toBe(false);
  });

  it('phòng đông: lần đầu gửi ngay, các lần sau gộp thành một', () => {
    for (let i = 0; i < 50; i++) broadcast.request('a');
    expect(sent).toEqual(['a']);
    expect(broadcast.pending('a')).toBe(true);
    jest.advanceTimersByTime(broadcastGap(size));
    expect(sent).toEqual(['a', 'a']);
    expect(broadcast.pending('a')).toBe(false);
  });

  it('mỗi phòng đếm riêng; đã quên phòng thì không gửi nữa', () => {
    broadcast.request('a');
    broadcast.request('b');
    broadcast.request('a');
    expect(sent).toEqual(['a', 'b']);
    broadcast.forget('a');
    jest.advanceTimersByTime(5000);
    expect(sent).toEqual(['a', 'b']);
  });

  it('giãn nhịp theo số người, có mức trần', () => {
    expect(broadcastGap(100)).toBe(500);
    expect(broadcastGap(300)).toBe(1500);
    expect(broadcastGap(1000)).toBe(1500);
  });
});
