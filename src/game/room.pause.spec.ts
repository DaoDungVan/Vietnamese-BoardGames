import { BadRequestException } from '@nestjs/common';
import { OFFLINE_GRACE_MS, RoomService } from './room.service';
import { secureRandom } from './secure-random';

const INTERVAL = 10000;

function startedGame() {
  const svc = new RoomService(INTERVAL, secureRandom);
  const code = svc.createRoom('host', 'An');
  svc.joinRoom('guest', code, 'Bình');
  svc.startGame('host');
  jest.advanceTimersByTime(INTERVAL);
  return { svc, code };
}

const drawn = (svc: RoomService, id = 'guest') => svc.viewFor(id)!.history.length;

describe('tạm dừng ván', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('đang tạm dừng thì không ra số; quay tiếp đợi trọn một nhịp', () => {
    const { svc } = startedGame();
    jest.advanceTimersByTime(INTERVAL / 2);
    svc.setPaused('host', true);
    expect(svc.viewFor('guest')!.paused).toBe(true);
    jest.advanceTimersByTime(INTERVAL * 20);
    expect(drawn(svc)).toBe(1);

    svc.setPaused('host', false);
    jest.advanceTimersByTime(INTERVAL - 1);
    expect(drawn(svc)).toBe(1);
    jest.advanceTimersByTime(1);
    expect(drawn(svc)).toBe(2);
  });

  it('bấm quay tiếp hai lần không làm số ra nhanh gấp đôi', () => {
    const { svc } = startedGame();
    svc.setPaused('host', true);
    svc.setPaused('host', false);
    svc.setPaused('host', false);
    jest.advanceTimersByTime(INTERVAL);
    expect(drawn(svc)).toBe(2);
  });

  it('người chơi không phải chủ phòng thì không tạm dừng được', () => {
    const { svc } = startedGame();
    expect(svc.viewFor('guest')!.canPause).toBe(false);
    expect(() => svc.setPaused('guest', true)).toThrow(BadRequestException);
  });

  it('chủ phòng mất kết nối thì người khác bấm được, chủ vào lại thì thôi', () => {
    const { svc, code } = startedGame();
    const token = svc.viewFor('host')!.token;
    svc.disconnect('host');
    expect(svc.viewFor('guest')!.canPause).toBe(true);
    svc.setPaused('guest', true);

    svc.resume('host2', code, token);
    expect(svc.viewFor('host2')!.paused).toBe(true);
    expect(svc.viewFor('guest')!.canPause).toBe(false);
    svc.setPaused('host2', false);
    expect(svc.viewFor('guest')!.paused).toBe(false);
  });

  it('đang tạm dừng vẫn đánh bù được và vẫn khóa người mới', () => {
    const { svc, code } = startedGame();
    svc.setPaused('host', true);
    const n = svc.viewFor('guest')!.history[0];
    svc.mark('guest', n);
    expect(svc.viewFor('guest')!.marks).toEqual([n]);
    expect(() => svc.joinRoom('late', code, 'Cường')).toThrow(BadRequestException);
  });

  it('chỉ tạm dừng được khi ván đang chạy; ván mới không còn tạm dừng', () => {
    const svc = new RoomService(INTERVAL, secureRandom);
    svc.createRoom('host', 'An');
    expect(() => svc.setPaused('host', true)).toThrow(BadRequestException);
    svc.startGame('host');
    jest.advanceTimersByTime(INTERVAL * 91);
    expect(svc.viewFor('host')!.status).toBe('finished');
    expect(() => svc.setPaused('host', true)).toThrow(BadRequestException);
    svc.playAgain('host');
    expect(svc.viewFor('host')!.paused).toBe(false);
  });

  it('tạm dừng rồi không còn ai kết nối quá lâu thì phòng vẫn bị xóa', () => {
    const { svc, code } = startedGame();
    svc.setPaused('host', true);
    svc.disconnect('host');
    svc.disconnect('guest');
    jest.advanceTimersByTime(OFFLINE_GRACE_MS);
    expect(svc.has(code)).toBe(false);
  });
});
