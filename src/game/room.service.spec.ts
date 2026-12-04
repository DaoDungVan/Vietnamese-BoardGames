import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { RoomView } from '../shared/protocol';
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
    expect(view?.players).toEqual([
      {
        id: expect.any(String),
        name: 'An',
        isCai: false,
        isHost: true,
        online: true,
        chosen: false,
        out: false,
      },
    ]);
    expect(view?.sheets).toHaveLength(2);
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

  it('mỗi người nhận 2 tờ dò với số khác nhau', () => {
    const svc = makeService();
    const code = svc.createRoom('host', 'An');
    svc.joinRoom('guest', code, 'Bình');
    const mine = svc.viewFor('host')!.sheets;
    const theirs = svc.viewFor('guest')!.sheets;
    expect(mine).toHaveLength(2);
    expect(mine.flatMap((s) => allNumbers(s.rows))).toHaveLength(90);
    expect(theirs.map((s) => s.rows)).not.toEqual(mine.map((s) => s.rows));
  });

  it('hai tờ của một người luôn cùng màu, màu chọn ngẫu nhiên', () => {
    const svc = makeService();
    const code = svc.createRoom('p0', 'An');
    for (let i = 1; i < 60; i++) svc.joinRoom('p' + i, code, 'Khách ' + i);
    const colors = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const [first, second] = svc.viewFor('p' + i)!.sheets;
      expect(second.color).toBe(first.color);
      colors.add(first.color);
    }
    expect(colors.size).toBeGreaterThan(1);
  });

  it('bấm số nào cũng đánh được, bấm lần nữa thì bỏ', () => {
    const svc = makeService();
    svc.createRoom('host', 'An');
    svc.startGame('host');
    // Số 1 chưa được gọi vẫn đánh được, như đặt cờ trên tờ giấy.
    svc.mark('host', 1);
    expect(svc.viewFor('host')?.marks).toEqual([1]);
    svc.mark('host', 1);
    expect(svc.viewFor('host')?.marks).toEqual([]);
  });

  it('hệ thống không đánh hộ người chơi', () => {
    const svc = makeService();
    svc.createRoom('host', 'An');
    svc.startGame('host');
    jest.advanceTimersByTime(INTERVAL * 20);
    expect(svc.viewFor('host')?.history).toHaveLength(20);
    expect(svc.viewFor('host')?.marks).toEqual([]);
  });

  it('đánh cả hàng nhưng có số chưa gọi thì kinh sai, ván vẫn tiếp tục', () => {
    const svc = makeService();
    svc.createRoom('host', 'An');
    svc.startGame('host');
    rowNumbers(svc.viewFor('host')!.sheets[0].rows, 0).forEach((n) =>
      svc.mark('host', n),
    );
    expect(svc.claimKinh('host')).toBe(
      'Kinh chưa đúng: hàng bạn đánh còn số chưa được gọi.',
    );
    expect(svc.viewFor('host')?.status).toBe('playing');
  });

  it('không giới hạn người chơi: ai vào cũng có 2 tờ riêng', () => {
    const svc = makeService();
    const code = svc.createRoom('p0', 'An');
    for (let i = 1; i < 300; i++) svc.joinRoom('p' + i, code, 'Khách ' + i);
    const sheets = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const view = svc.viewFor('p' + i)!;
      expect(view.sheets).toHaveLength(2);
      sheets.add(JSON.stringify(view.sheets.map((s) => s.rows)));
    }
    expect(sheets.size).toBe(300);
    expect(svc.viewFor('p0')?.players).toHaveLength(300);
  });

  it('trùng tên thì được thêm số để phân biệt người kinh', () => {
    const svc = makeService();
    const code = svc.createRoom('a', 'Cô Ba');
    svc.joinRoom('b', code, 'Cô Ba');
    svc.joinRoom('c', code, 'Cô Ba');
    expect(svc.viewFor('a')?.players.map((p) => p.name)).toEqual([
      'Cô Ba',
      'Cô Ba 2',
      'Cô Ba 3',
    ]);
  });

  // Ghi lại trạng thái mà gateway sẽ gửi đi.
  function recordViews(svc: RoomService, playerId: string): RoomView[] {
    const views: RoomView[] = [];
    svc.on('changed', () => {
      const view = svc.viewFor(playerId);
      if (view) views.push(view);
    });
    return views;
  }

  it('quay hết 90 số: ván kết thúc, phòng vẫn còn', () => {
    const svc = makeService();
    const views = recordViews(svc, 'host');
    const code = svc.createRoom('host', 'An');
    svc.startGame('host');

    // Sau số thứ 90 vẫn còn một nhịp để Kinh.
    jest.advanceTimersByTime(INTERVAL * 90);
    expect(svc.viewFor('host')?.status).toBe('playing');
    expect(svc.viewFor('host')?.remaining).toBe(0);

    jest.advanceTimersByTime(INTERVAL);
    const last = views[views.length - 1];
    expect(last.status).toBe('finished');
    expect(last.winner).toBeNull();
    expect(last.notes).toEqual(['Đã quay hết 90 số, không ai kinh.']);
    expect(svc.has(code)).toBe(true);
    expect(svc.viewFor('host')?.status).toBe('finished');
    expect(jest.getTimerCount()).toBe(0);
  });

  // Quay tới khi cả hàng được gọi rồi trả về 5 số của hàng đó.
  function waitForRow(svc: RoomService, sheet: number, row: number): number[] {
    const numbers = rowNumbers(svc.viewFor('host')!.sheets[sheet].rows, row);
    while (!numbers.every((n) => svc.viewFor('host')!.history.includes(n))) {
      jest.advanceTimersByTime(INTERVAL);
    }
    return numbers;
  }

  it('đủ 5 số một hàng là kinh: cả phòng được báo, ngừng quay số', () => {
    const svc = makeService(3);
    const guestViews = recordViews(svc, 'guest');
    const code = svc.createRoom('host', 'An');
    svc.joinRoom('guest', code, 'Bình');
    svc.startGame('host');

    const numbers = waitForRow(svc, 1, 4);
    numbers.forEach((n) => svc.mark('host', n));
    expect(svc.claimKinh('host')).toBe('Bạn KINH!');

    const last = guestViews[guestViews.length - 1];
    expect(last.status).toBe('finished');
    expect(last.winner).toBe('An');
    expect(last.notes[0]).toBe('An KINH! Tờ 2, hàng 5: ' + numbers.join(' - '));
    expect(svc.has(code)).toBe(true);
    expect(() => svc.claimKinh('guest')).toThrow(BadRequestException);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('mới đánh 4 trên 5 số thì chưa kinh', () => {
    const svc = makeService(5);
    svc.createRoom('host', 'An');
    svc.startGame('host');
    waitForRow(svc, 0, 0)
      .slice(1)
      .forEach((n) => svc.mark('host', n));
    expect(svc.claimKinh('host')).toBe('Chưa có hàng nào đủ 5 số đã đánh dấu.');
    expect(svc.viewFor('host')?.winner).toBeNull();
    expect(svc.viewFor('host')?.status).toBe('playing');
  });

  it('vào lại đúng phòng đang ở thì phòng và tờ dò giữ nguyên', () => {
    const svc = makeService();
    const code = svc.createRoom('host', 'An');
    const sheets = svc.viewFor('host')?.sheets;
    svc.joinRoom('host', code, 'An');
    expect(svc.has(code)).toBe(true);
    expect(svc.viewFor('host')?.sheets).toEqual(sheets);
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
