import { BadRequestException } from '@nestjs/common';
import type { BauCuaView, Card, XiDachView } from '../../shared/games';
import { RoomService } from '../room.service';
import { secureRandom } from '../secure-random';
import { CUT_MS, DROP_MS, TableService } from './table.service';
import * as xd from './xidach.round';

const card = (rank: number): Card => ({ rank, suit: 0 });

// Phòng có cái "an" (chủ phòng) và hai người chơi "binh", "chi".
function table(game: 'baucua' | 'xidach') {
  const rooms = new RoomService(10000, secureRandom);
  const tables = new TableService(rooms);
  const code = rooms.createRoom('an', 'An', undefined, game);
  rooms.joinRoom('binh', code, 'Bình');
  rooms.joinRoom('chi', code, 'Chi');
  tables.claimCai('an');
  const room = rooms.seatOf('an').room;
  const view = <T>(id: string): T => rooms.viewFor(id)!.table!.round as T;
  const board = (id = 'an') =>
    Object.fromEntries(rooms.viewFor(id)!.table!.board.map((r) => [r.name, r.net]));
  return { rooms, tables, code, room, view, board };
}

// Xì dách với bài xếp sẵn. top: chia 2 vòng cho Bình, Chi, An; bottom: lá rút thêm,
// phần tử đầu được rút trước.
function deal(top: number[], bottom: number[] = [], extra: number[] = []) {
  const t = table('xidach');
  t.tables.xiDachBet('binh', 5);
  extra.forEach((amount) => t.tables.xiDachBet('binh', amount, 1));
  t.tables.xiDachBet('chi', 10);
  t.tables.shuffle('an');
  t.room.xiDach.deck = [...top, ...[...bottom].reverse()].map(card);
  // Kinh sát đầu rồi chuyển lại để thứ tự bài đúng như xếp.
  const deck = t.room.xiDach.deck;
  t.room.xiDach.deck = [deck[deck.length - 1], ...deck.slice(0, -1)];
  t.tables.cut('binh', 1);
  return t;
}

describe('làm cái', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('ai cũng nhận cái được khi trống, nghỉ thì người khác nhận', () => {
    const { rooms, tables } = table('baucua');
    expect(() => tables.claimCai('binh')).toThrow('Đã có người làm cái');
    expect(() => tables.releaseCai('binh')).toThrow(BadRequestException);
    tables.releaseCai('an');
    tables.claimCai('binh');
    expect(rooms.viewFor('chi')!.table!.cai.name).toBe('Bình');
  });
});

describe('bầu cua trong phòng', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('đặt, lắc, mở: kết quả chỉ lộ khi mở, tổng của cái bù đúng', () => {
    const { tables, view, board } = table('baucua');
    expect(() => tables.bauCuaBet('an', 'cua', 5)).toThrow('Cái không đặt');
    tables.bauCuaBet('binh', 'cua', 5);
    tables.bauCuaBet('binh', 'nai', 2);
    tables.bauCuaBet('chi', 'tom', 10);
    expect(() => tables.shake('binh')).toThrow(BadRequestException);
    tables.bauCuaReady('binh', true);
    tables.bauCuaReady('chi', true);
    tables.shake('an');
    expect(view<BauCuaView>('an').dice).toBeNull();
    expect(() => tables.bauCuaBet('chi', 'tom', 2)).toThrow('Đã khóa cửa');

    tables.open('an');
    const opened = view<BauCuaView>('binh');
    expect(opened.dice).toHaveLength(3);
    const total = opened.players.reduce((sum, p) => sum + p.result!, 0);
    expect(opened.caiResult).toBe(-total || 0);
    expect(Object.values(board()).reduce((a, b) => a + b, 0)).toBe(0);
    tables.bauCuaNext('an');
    expect(view<BauCuaView>('binh').players).toEqual([]);
  });

  it('cái chỉ lắc được khi mọi người đã chốt, hoặc chủ động không đợi', () => {
    const { rooms, tables, view } = table('baucua');
    tables.bauCuaBet('binh', 'cua', 5);
    expect(view<BauCuaView>('an')).toMatchObject({
      readyCount: 0,
      voters: 2,
      waiting: ['Bình', 'Chi'],
    });
    expect(() => tables.shake('an')).toThrow('Còn người chưa chốt');
    expect(() => tables.bauCuaReady('an', true)).toThrow('Cái không cần chốt');

    tables.bauCuaReady('binh', true);
    expect(() => tables.bauCuaBet('binh', 'nai', 2)).toThrow('Bạn đã chốt');
    tables.bauCuaReady('binh', false);
    tables.bauCuaBet('binh', 'nai', 2);
    tables.bauCuaReady('binh', true);
    // Chi không đặt gì cũng chốt được là ván này không chơi.
    tables.bauCuaReady('chi', true);
    expect(view<BauCuaView>('an').waiting).toEqual([]);
    tables.shake('an');
    tables.open('an');
    tables.bauCuaNext('an');
    expect(view<BauCuaView>('binh')).toMatchObject({ ready: false, readyCount: 0 });

    // Người rớt mạng không làm cả bàn phải đợi.
    tables.bauCuaBet('binh', 'cua', 5);
    tables.bauCuaReady('binh', true);
    rooms.disconnect('chi');
    expect(view<BauCuaView>('an').waiting).toEqual([]);
    tables.shake('an');
  });

  it('cái rớt mạng quá 60 giây khi đã lắc thì hủy ván và nhả vai', () => {
    const { rooms, tables, view } = table('baucua');
    tables.bauCuaBet('binh', 'cua', 5);
    tables.shake('an', true);
    rooms.disconnect('an');
    jest.advanceTimersByTime(DROP_MS);
    expect(view<BauCuaView>('binh').phase).toBe('betting');
    expect(rooms.viewFor('binh')!.table!.cai.name).toBeNull();
    expect(rooms.viewFor('binh')!.table!.board[0]).toMatchObject({ name: 'An', drops: 1 });
  });
});

describe('xì dách trong phòng', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('không ai thấy bài người khác khi chưa lật', () => {
    const { rooms, view } = deal([10, 9, 8, 7, 6, 13]);
    const binh = view<XiDachView>('binh');
    expect(binh.hands[0].cards).toHaveLength(2);
    expect(binh.seats.find((s) => s.name === 'Chi')!.cards).toBeNull();
    expect(binh.dealer.cards).toBeNull();
    const cai = view<XiDachView>('an');
    expect(cai.seats.every((s) => s.cards === null && s.count === 2)).toBe(true);
    expect(JSON.stringify(rooms.viewFor('binh'))).not.toContain('deck');
  });

  it('rút lá dưới cùng theo lượt, cái xét từng tụ rồi rút tiếp, kết quả đã chốt', () => {
    // Bình 10+4, Chi 10+8, An 10+6. Rút: Bình +3, An +9.
    const { tables, view, board } = deal([10, 10, 10, 4, 8, 6], [3, 9]);
    expect(() => tables.draw('chi')).toThrow('Chưa tới lượt');
    expect(() => tables.stand('binh')).toThrow('Chưa đủ 16');
    tables.draw('binh');
    expect(view<XiDachView>('binh').hands[0].label).toBe('17 điểm');
    tables.stand('binh');
    tables.stand('chi');
    expect(view<XiDachView>('an').canCheck).toBe(true);

    const chi = view<XiDachView>('an').seats.find((s) => s.name === 'Chi')!;
    tables.check('an', chi.id);
    tables.draw('an');
    tables.check('an');
    const end = view<XiDachView>('binh');
    expect(end.phase).toBe('done');
    // Chi 18 thắng 16 của cái lúc xét; cái rút lên 25 nên Bình 17 thắng.
    expect(board()).toEqual({ Chi: 10, Bình: 5, An: -15 });
  });

  it('bài cái úp cả khi xét và hết ván, chỉ lật khi cái khoe', () => {
    // Bình 10+8, Chi 10+9, An 10+7.
    const { rooms, tables, view } = deal([10, 10, 10, 8, 9, 7]);
    const title = () => rooms.viewFor('binh')!.table!.history[0].title;
    expect(() => tables.show('an')).toThrow('Chưa khoe bài được');
    tables.stand('binh');
    tables.stand('chi');
    expect(() => tables.show('binh')).toThrow('Chỉ cái');
    expect(view<XiDachView>('an').canShow).toBe(true);
    tables.check('an');
    const hidden = view<XiDachView>('binh');
    expect(hidden.phase).toBe('done');
    expect(hidden.dealer).toMatchObject({ cards: null, label: null, shown: false, count: 2 });
    expect(title()).toBe('Ván 1: cái úp bài');

    tables.show('an');
    const shown = view<XiDachView>('binh');
    expect(shown.dealer).toMatchObject({ label: '17 điểm', shown: true });
    expect(shown.dealer.cards).toHaveLength(2);
    expect(title()).toBe('Ván 1: cái 17 điểm');
    expect(view<XiDachView>('an').canShow).toBe(false);
  });

  it('cái có xì dách thì lật ngay, thua gấp đôi; chờ cái mở ván mới mới đặt được', () => {
    const { tables, view, board } = deal([10, 10, 1, 7, 8, 13]);
    expect(view<XiDachView>('binh').phase).toBe('done');
    expect(board()).toEqual({ An: 30, Bình: -10, Chi: -20 });
    expect(() => tables.xiDachBet('binh', 2)).toThrow('Chờ cái bấm Ván mới');
    tables.xiDachNext('an');
    tables.xiDachBet('binh', 2);
    expect(view<XiDachView>('chi').phase).toBe('betting');
  });

  it('không ai kinh bài thì 10 giây sau máy kinh giùm', () => {
    const t = table('xidach');
    t.tables.xiDachBet('binh', 5);
    t.tables.shuffle('an');
    expect(t.view<XiDachView>('binh').youCut).toBe(true);
    jest.advanceTimersByTime(CUT_MS);
    expect(['playing', 'done']).toContain(t.view<XiDachView>('binh').phase);
  });

  it('ngồi im bị bỏ lượt: chưa đủ 16 thì thua', () => {
    const { tables, view } = deal([10, 10, 10, 4, 8, 7]);
    expect(() => tables.skip('binh')).toThrow(BadRequestException);
    tables.skip('an');
    const seat = view<XiDachView>('an').seats.find((s) => s.name === 'Bình')!;
    expect(seat.result).toMatchObject({ outcome: 'lose', delta: -5 });
  });

  it('rớt mạng quá 60 giây thì huề và được ghi lại; vào lại kịp thì chơi tiếp', () => {
    const { rooms, room, code, view } = deal([10, 10, 10, 4, 8, 7]);
    const token = rooms.viewFor('binh')!.token;
    const own = () => [...room.xiDach.hands.values()].find((h) => h.owner === token)!;
    rooms.disconnect('binh');
    jest.advanceTimersByTime(DROP_MS - 1000);
    rooms.resume('binh2', code, token);
    jest.advanceTimersByTime(DROP_MS);
    expect(view<XiDachView>('binh2').yourTurn).toBe(true);

    rooms.disconnect('binh2');
    jest.advanceTimersByTime(DROP_MS);
    expect(own().result).toMatchObject({ outcome: 'push', delta: 0 });
    expect(room.xiDach.board.rows.get(token)!.drops).toBe(1);
    expect(view<XiDachView>('chi').yourTurn).toBe(true);
  });

  it('đã quắc rồi mới rớt mạng thì vẫn thua', () => {
    const { rooms, tables, room } = deal([10, 10, 10, 5, 8, 7], [9]);
    const token = rooms.viewFor('binh')!.token;
    tables.draw('binh');
    rooms.disconnect('binh');
    jest.advanceTimersByTime(DROP_MS);
    const own = [...room.xiDach.hands.values()].find((h) => h.owner === token)!;
    expect(own.result).toMatchObject({ outcome: 'lose', delta: -5 });
  });

  it('cái rớt mạng giữa ván thì hủy ván, không ai mất điểm', () => {
    const { rooms, view, board } = deal([10, 10, 10, 4, 8, 7]);
    rooms.disconnect('an');
    jest.advanceTimersByTime(DROP_MS);
    expect(view<XiDachView>('binh').phase).toBe('betting');
    expect(board('binh')).toEqual({ Bình: 0, Chi: 0, An: 0 });
  });

  it('đang trong ván mà rời phòng thì vẫn giữ chỗ', () => {
    const { rooms } = deal([10, 10, 10, 4, 8, 7]);
    expect(rooms.viewFor('binh')!.table!.held).toBe(true);
    rooms.leave('binh');
    expect(rooms.viewFor('an')!.players).toHaveLength(3);
  });

  it('hai tụ: mỗi tụ một bộ bài, điểm riêng, rút lần lượt; bảng điểm cộng chung', () => {
    // Chia: Bình tụ 1 10+9, tụ 2 10+7, Chi 10+8, An 10+8.
    const { tables, view, board } = deal([10, 10, 10, 10, 9, 7, 8, 8], [], [2]);
    const binh = view<XiDachView>('binh');
    expect(binh.hands.map((h) => [h.tu, h.bet, h.label, h.turn])).toEqual([
      [1, 5, '19 điểm', true],
      [2, 2, '17 điểm', false],
    ]);
    expect(view<XiDachView>('chi').seats.map((s) => [s.name, s.tu, s.cards])).toEqual([
      ['Bình', 1, null],
      ['Bình', 2, null],
      ['Chi', 0, expect.any(Array)],
    ]);
    tables.stand('binh');
    expect(view<XiDachView>('binh').turn).toBe('Bình tụ 2');
    tables.stand('binh');
    tables.stand('chi');
    tables.check('an', view<XiDachView>('an').seats[1].id);
    tables.check('an');
    // Tụ 1 thắng 5, tụ 2 thua 2, Chi huề.
    expect(board()).toEqual({ Bình: 3, Chi: 0, An: -3 });
    expect(view<XiDachView>('binh').hands.map((h) => h.result!.delta)).toEqual([5, -2]);
  });

  it('tối đa 2 tụ; gửi 0 điểm thì bỏ tụ', () => {
    const { tables, view } = table('xidach');
    tables.xiDachBet('binh', 5);
    tables.xiDachBet('binh', 10, 1);
    tables.xiDachBet('binh', 2, 1);
    expect(view<XiDachView>('binh').myBets).toEqual([5, 2]);
    tables.xiDachBet('binh', 0, 1);
    expect(view<XiDachView>('binh').myBets).toEqual([5]);
    tables.xiDachBet('binh', 0);
    expect(view<XiDachView>('binh').myBets).toEqual([]);
  });

  it('quá 10 người thì dùng hai bộ bài, tối đa 20 người một bàn', () => {
    const { rooms, tables, code, room } = table('xidach');
    const ids = ['binh', 'chi', ...Array.from({ length: 18 }, (_, i) => `p${i}`)];
    for (const id of ids.slice(2)) rooms.joinRoom(id, code, id);
    for (const id of ids.slice(0, 19)) tables.xiDachBet(id, 2);
    expect(() => tables.xiDachBet(ids[19], 2)).toThrow('Bàn đã đủ 20 người');
    tables.shuffle('an');
    expect(room.xiDach.deck).toHaveLength(104);
    expect(xd.xdActive(room.xiDach)).toBe(true);
  });
});
