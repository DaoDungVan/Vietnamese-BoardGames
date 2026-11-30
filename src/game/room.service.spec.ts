import { BadRequestException, NotFoundException } from '@nestjs/common';
import { allNumbers, Rng, rowNumbers } from './loto.logic';
import { RoomService } from './room.service';

function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const INTERVAL = 1000;

function makeService(seed = 1): RoomService {
  return new RoomService(INTERVAL, seeded(seed));
}

describe('RoomService', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('tạo phòng với mã PIN 6 số và chủ phòng là người tạo', () => {
    const svc = makeService();
    const code = svc.createRoom('host', 'An');
    expect(code).toMatch(/^\d{6}$/);
    const view = svc.viewFor('host');
    expect(view).not.toBeNull();
    expect(view?.isHost).toBe(true);
    expect(view?.status).toBe('waiting');
    expect(view?.players).toEqual([{ name: 'An', isHost: true }]);
    expect(view?.ticket).toHaveLength(3);
  });

  it('phát sự kiện changed khi phòng thay đổi', () => {
    const svc = makeService();
    const spy = jest.fn();
    svc.on('changed', spy);
    const code = svc.createRoom('host', 'An');
    expect(spy).toHaveBeenCalledWith(code);
  });

  it('người chơi vào bằng mã PIN và tên; mã sai thì báo không tìm thấy', () => {
    const svc = makeService();
    const code = svc.createRoom('host', 'An');
    svc.joinRoom('guest', code, 'Bình');
    expect(svc.viewFor('guest')?.isHost).toBe(false);
    expect(svc.viewFor('host')?.players).toHaveLength(2);
    expect(() => svc.joinRoom('x', '000000', 'Cường')).toThrow(NotFoundException);
  });

  it('tên trống bị từ chối', () => {
    const svc = makeService();
    const code = svc.createRoom('host', 'An');
    expect(() => svc.joinRoom('guest', code, '   ')).toThrow(BadRequestException);
  });

  it('chỉ chủ phòng mới bắt đầu được, và chỉ bắt đầu một lần', () => {
    const svc = makeService();
    const code = svc.createRoom('host', 'An');
    svc.joinRoom('guest', code, 'Bình');
    expect(() => svc.startGame('guest')).toThrow(BadRequestException);
    svc.startGame('host');
    expect(svc.viewFor('host')?.status).toBe('playing');
    expect(() => svc.startGame('host')).toThrow(BadRequestException);
  });

  it('số được quay theo timer và mọi người thấy cùng một lịch sử', () => {
    const svc = makeService();
    const code = svc.createRoom('host', 'An');
    svc.joinRoom('guest', code, 'Bình');
    svc.startGame('host');
    jest.advanceTimersByTime(INTERVAL * 3);
    const hostView = svc.viewFor('host');
    const guestView = svc.viewFor('guest');
    expect(hostView?.history).toHaveLength(3);
    expect(guestView?.history).toEqual(hostView?.history);
  });

  it('đánh dấu: không được đánh số chưa gọi hoặc không có trên vé', () => {
    const svc = makeService();
    const code = svc.createRoom('host', 'An');
    svc.startGame('host');
    const ticketNums = allNumbers(svc.viewFor('host')!.ticket);
    expect(() => svc.mark('host', ticketNums[0])).toThrow(BadRequestException);
    const offTicket = Array.from({ length: 90 }, (_, i) => i + 1).find(
      (n) => !ticketNums.includes(n),
    ) as number;
    expect(() => svc.mark('host', offTicket)).toThrow(BadRequestException);
    expect(code).toMatch(/^\d{6}$/);
  });

  it('ăn lô khi đủ 5 số một hàng đã gọi và đánh dấu', () => {
    const svc = makeService(5);
    svc.createRoom('host', 'An');
    svc.startGame('host');

    // Quay tới khi cả hàng 1 đã được gọi.
    const row = rowNumbers(svc.viewFor('host')!.ticket, 0);
    let view = svc.viewFor('host')!;
    for (let i = 0; i < 90 && !row.every((n) => view.history.includes(n)); i++) {
      jest.advanceTimersByTime(INTERVAL);
      view = svc.viewFor('host')!;
    }
    expect(row.every((n) => view.history.includes(n))).toBe(true);

    row.forEach((n) => svc.mark('host', n));
    const message = svc.claimLo('host');
    expect(message).toContain('Bạn ăn lô hàng 1');
    expect(svc.viewFor('host')?.rowWinners[0]).toBe('An');
  });

  it('kinh chưa đủ thì không thắng', () => {
    const svc = makeService();
    svc.createRoom('host', 'An');
    svc.startGame('host');
    expect(svc.claimKinh('host')).toBe('Chưa đủ 15 số đã đánh dấu.');
    expect(svc.viewFor('host')?.winner).toBeNull();
  });

  it('quay hết 90 số thì ván kết thúc và không ai thắng', () => {
    const svc = makeService();
    svc.createRoom('host', 'An');
    svc.startGame('host');
    jest.advanceTimersByTime(INTERVAL * 90);
    const view = svc.viewFor('host');
    expect(view?.status).toBe('finished');
    expect(view?.winner).toBeNull();
    expect(view?.notes).toEqual(['Đã quay hết 90 số, không ai kinh.']);
    expect(() => svc.mark('host', 1)).toThrow(BadRequestException);
  });

  it('chủ phòng thoát thì chuyển cho người kế tiếp; phòng trống thì bị xóa', () => {
    const svc = makeService();
    const code = svc.createRoom('host', 'An');
    svc.joinRoom('guest', code, 'Bình');
    svc.leave('host');
    expect(svc.viewFor('guest')?.isHost).toBe(true);
    svc.leave('guest');
    expect(svc.playerIds(code)).toEqual([]);
    expect(() => svc.joinRoom('late', code, 'Dũng')).toThrow(NotFoundException);
  });
});
