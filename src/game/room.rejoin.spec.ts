import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OFFLINE_GRACE_MS, RoomService } from './room.service';
import { secureRandom } from './secure-random';

const INTERVAL = 10000;

// Phòng có chủ "host" và khách "guest".
function twoPlayers() {
  const svc = new RoomService(INTERVAL, secureRandom);
  const code = svc.createRoom('host', 'An');
  svc.joinRoom('guest', code, 'Bình');
  const token = svc.viewFor('guest')!.token;
  return { svc, code, token };
}

describe('khóa phòng và vào lại', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('mỗi người có mã bí mật riêng, không lộ mã của người khác', () => {
    const { svc, token } = twoPlayers();
    const hostView = svc.viewFor('host')!;
    expect(hostView.token).not.toBe(token);
    expect(JSON.stringify(hostView)).not.toContain(token);
  });

  it('ván đã bắt đầu thì người mới không vào được', () => {
    const { svc, code } = twoPlayers();
    svc.startGame('host');
    expect(() => svc.joinRoom('late', code, 'Dũng')).toThrow(BadRequestException);
    expect(svc.viewFor('late')).toBeNull();
  });

  it.each(['disconnect', 'leave'] as const)(
    'đang chơi mà %s thì vào lại vẫn đúng tờ và số đã đánh, không có tờ mới',
    (how) => {
      const { svc, code, token } = twoPlayers();
      svc.startGame('host');
      jest.advanceTimersByTime(INTERVAL);
      svc.mark('guest', 7);
      const before = svc.viewFor('guest')!;

      svc[how]('guest');
      expect(svc.viewFor('host')!.players[1]).toMatchObject({
        name: 'Bình',
        online: false,
      });
      // Không thể bỏ chỗ rồi xin tờ mới giữa ván.
      expect(() => svc.joinRoom('guest2', code, 'Bình')).toThrow(BadRequestException);

      jest.advanceTimersByTime(INTERVAL * 2);
      expect(svc.resume('guest2', code, token)).toBeNull();
      const after = svc.viewFor('guest2')!;
      expect(after.sheets).toEqual(before.sheets);
      expect(after.marks).toEqual([7]);
      expect(after.history).toHaveLength(3);
      expect(after.players[1].online).toBe(true);
      expect(svc.playerIds(code).sort()).toEqual(['guest2', 'host']);
      svc.mark('guest2', 7);
      expect(svc.viewFor('guest2')!.marks).toEqual([]);
    },
  );

  it('sai mã bí mật thì không vào được chỗ của ai', () => {
    const { svc, code } = twoPlayers();
    svc.startGame('host');
    expect(() =>
      svc.resume('thief', code, '00000000-0000-4000-8000-000000000000'),
    ).toThrow(NotFoundException);
  });

  it('mở chỗ ở kết nối mới khi kết nối cũ còn đó thì kết nối cũ bị thay', () => {
    const { svc, code, token } = twoPlayers();
    expect(svc.resume('tab2', code, token)).toBe('guest');
    expect(svc.viewFor('guest')).toBeNull();
    expect(svc.viewFor('tab2')!.players).toHaveLength(2);
    // Kết nối cũ ngắt sau đó không ảnh hưởng chỗ ngồi.
    svc.disconnect('guest');
    expect(svc.viewFor('tab2')!.players[1].online).toBe(true);
  });

  it('đang chờ mà rớt mạng thì giữ chỗ, quá hạn mới bỏ', () => {
    const { svc, code, token } = twoPlayers();
    svc.disconnect('guest');
    jest.advanceTimersByTime(OFFLINE_GRACE_MS - 1000);
    svc.resume('back', code, token);
    jest.advanceTimersByTime(OFFLINE_GRACE_MS);
    expect(svc.viewFor('host')!.players).toHaveLength(2);

    svc.disconnect('back');
    jest.advanceTimersByTime(OFFLINE_GRACE_MS);
    expect(svc.viewFor('host')!.players).toHaveLength(1);
    expect(() => svc.resume('again', code, token)).toThrow(NotFoundException);
  });

  it('chủ phòng một mình rời trình duyệt để gửi link: phòng vẫn còn', () => {
    const svc = new RoomService(INTERVAL, secureRandom);
    const code = svc.createRoom('host', 'An');
    const token = svc.viewFor('host')!.token;
    svc.disconnect('host');
    svc.joinRoom('friend', code, 'Bình');
    svc.resume('host-back', code, token);
    expect(svc.viewFor('host-back')!.isHost).toBe(true);
    jest.advanceTimersByTime(OFFLINE_GRACE_MS * 2);
    expect(svc.has(code)).toBe(true);
  });

  it('không ai quay lại quá hạn thì phòng bị xóa và không còn hẹn giờ nào', () => {
    const { svc, code } = twoPlayers();
    svc.startGame('host');
    svc.disconnect('host');
    svc.disconnect('guest');
    jest.advanceTimersByTime(OFFLINE_GRACE_MS);
    expect(svc.has(code)).toBe(false);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('rớt mạng lúc chờ rồi ván bắt đầu thì chỗ vẫn còn trong ván', () => {
    const { svc, code, token } = twoPlayers();
    svc.disconnect('guest');
    svc.startGame('host');
    jest.advanceTimersByTime(OFFLINE_GRACE_MS + INTERVAL);
    svc.resume('back', code, token);
    expect(svc.viewFor('back')!.status).toBe('playing');
  });
});
