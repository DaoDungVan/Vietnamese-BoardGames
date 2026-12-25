import type { Card, GmView } from '../../shared/games';
import { arrange, canPair, isUseful, pairCount } from '../../shared/pairs';
import { RoomService } from '../room.service';
import { secureRandom } from '../secure-random';
import { GhepMuoiService } from './ghepmuoi.service';
import { DROP_MS, TableService } from './table.service';

const card = (rank: number, suit = 0): Card => ({ rank, suit });
const cards = (...ranks: number[]): Card[] => ranks.map((rank) => card(rank));

describe('luật ghép cặp', () => {
  it('tổng 10 thì ghép; 10 ghép J, Q, K; hình không ghép nhau', () => {
    for (const [a, b] of [[1, 9], [2, 8], [3, 7], [4, 6], [5, 5], [10, 11], [10, 12], [13, 10]]) {
      expect(canPair(a, b)).toBe(true);
    }
    for (const [a, b] of [[10, 10], [11, 12], [13, 13], [1, 1], [4, 5], [9, 11]]) {
      expect(canPair(a, b)).toBe(false);
    }
  });

  it('đếm được nhiều cặp nhất, lá thừa để riêng', () => {
    const { pairs, singles } = arrange(cards(5, 5, 5, 10, 11, 12, 1, 9));
    expect(pairs).toHaveLength(3);
    expect(singles.map((c) => c.rank).sort((a, b) => a - b)).toEqual([5, 12]);
    expect(pairCount(cards(10, 10, 11, 13))).toBe(2);
  });

  it('lá có ích là lá làm thêm được một cặp', () => {
    expect(isUseful(cards(2), card(8))).toBe(true);
    expect(isUseful(cards(2, 8), card(8))).toBe(false);
    expect(isUseful(cards(11), card(12))).toBe(false);
  });
});

// Phòng có cái "an", người chơi "binh" và "chi".
function table() {
  const rooms = new RoomService(10000, secureRandom);
  const tables = new TableService(rooms);
  const game = new GhepMuoiService(rooms);
  const code = rooms.createRoom('an', 'An', undefined, 'ghepmuoi');
  rooms.joinRoom('binh', code, 'Bình');
  rooms.joinRoom('chi', code, 'Chi');
  tables.claimCai('an');
  const room = rooms.seatOf('an').room;
  const view = (id: string): GmView => rooms.viewFor(id)!.table!.round as GmView;
  // Xếp lại bài sau khi chia để thử đúng tình huống.
  const set = (id: string, ...ranks: number[]) => {
    room.ghepMuoi.hands.get(rooms.seatOf(id).player.token)!.cards = cards(...ranks);
  };
  return { rooms, tables, game, code, room, view, set };
}

// Cái còn lẻ, Bình chờ lá 7, Chi chờ lá A.
function started() {
  let t = table();
  t.game.deal('an');
  // Thỉnh thoảng cái được chia sẵn 4 cặp, ván xong ngay: dựng lại phòng khác.
  while (t.room.ghepMuoi.phase !== 'playing') {
    t = table();
    t.game.deal('an');
  }
  t.set('an', 1, 1, 2, 2, 3, 3, 4, 4);
  t.set('binh', 2, 8, 4, 6, 3, 11, 12);
  t.set('chi', 9, 11, 12, 13, 13, 6, 6);
  t.room.ghepMuoi.table = [];
  return t;
}

// Ba cặp, còn lẻ một lá J: chờ đúng lá 10.
const WAITING_TEN = [1, 9, 2, 8, 3, 7, 11];

describe('một ván Ghép Mười', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('cái 8 lá, khách 7 lá; mỗi người chỉ thấy bài mình', () => {
    const t = table();
    t.game.deal('an');
    expect(t.view('binh').seats.map((s) => s.count)).toEqual([8, 7, 7]);
    expect(t.view('binh').deckLeft).toBe(52 - 22);
    const mine = t.view('binh').hand;
    expect(mine).toHaveLength(7);
    const sent = JSON.stringify(t.rooms.viewFor('chi'));
    expect(sent).not.toContain(JSON.stringify(mine));
    expect(t.view('chi')).not.toHaveProperty('deck');
  });

  it('cái bỏ lá mở màn; người tới lượt ăn lá vừa bỏ rồi phải bỏ 1 lá', () => {
    const t = started();
    expect(() => t.game.take('an', card(3))).toThrow('Bạn phải bỏ 1 lá trước');
    t.set('an', 1, 1, 2, 2, 3, 4, 4, 7);
    t.game.discard('an', card(7));
    expect(t.view('binh').yourTurn).toBe(true);
    expect(() => t.game.discard('binh', card(11))).toThrow('Bạn phải ăn hoặc bốc trước');
    expect(t.view('binh').canTake).toBe(true);
    expect(t.view('chi').canTake).toBe(false);
    t.game.take('binh', card(7));
    expect(t.view('binh').pairs).toBe(3);
    expect(t.view('chi').last).toEqual({ name: 'Bình', action: 'take', card: card(7) });
    t.game.discard('binh', card(11));
    expect(t.view('chi').yourTurn).toBe(true);
  });

  it('lá bỏ từ trước không ăn được nữa, chỉ lá người trước vừa bỏ', () => {
    const t = started();
    t.game.discard('an', card(3));
    // Lá 3 không ghép được với lá lẻ của Bình (3, J, Q).
    expect(t.view('binh').canTake).toBe(false);
    expect(() => t.game.take('binh', card(3))).toThrow('không ghép được');
    t.room.ghepMuoi.table.unshift(card(7));
    expect(() => t.game.take('binh', card(7))).toThrow('lá người trước vừa bỏ');
  });

  it('lá vừa bỏ ghép được vẫn được chọn bốc', () => {
    const t = started();
    t.set('an', 1, 1, 2, 2, 3, 4, 4, 7);
    t.game.discard('an', card(7));
    expect(t.view('binh').canDraw).toBe(true);
    t.game.draw('binh');
    expect(t.view('binh').hand).toHaveLength(8);
    // Bình bỏ lá khác thì lá 7 cũ nằm dưới, không còn ăn được.
    t.game.discard('binh', card(11));
    expect(() => t.game.take('chi', card(7))).toThrow('lá người trước vừa bỏ');
  });

  it('đã 3 cặp thì giành lá thắng dù chưa tới lượt', () => {
    const t = started();
    t.set('chi', ...WAITING_TEN);
    t.set('an', 1, 1, 2, 2, 3, 3, 4, 10);
    t.game.discard('an', card(10));
    const seen = t.view('binh');
    expect(seen.phase).toBe('done');
    expect(seen.winner).toBe('Chi');
    expect(seen.winnerHand).toHaveLength(8);
    expect(seen.last).toEqual({ name: 'Chi', action: 'claim', card: card(10), from: 'An' });
    expect(seen.table).toEqual([]);
  });

  it('nhiều người cùng chờ một lá thì ai gần lượt nhất được', () => {
    const t = started();
    t.set('binh', ...WAITING_TEN);
    t.set('chi', ...WAITING_TEN);
    t.set('an', 1, 1, 2, 2, 3, 3, 4, 10);
    t.game.discard('an', card(10));
    expect(t.view('chi').winner).toBe('Bình');
  });

  it('chưa đủ 3 cặp thì không giành, lượt qua như thường', () => {
    const t = started();
    t.set('chi', 1, 9, 2, 8, 6, 12, 11);
    t.set('an', 1, 1, 2, 2, 3, 3, 4, 10);
    t.game.discard('an', card(10));
    expect(t.view('chi').phase).toBe('playing');
    expect(t.view('binh').yourTurn).toBe(true);
  });

  it('lá bốc không lộ cho người khác', () => {
    const t = started();
    t.game.discard('an', card(3));
    t.room.ghepMuoi.deck.push(card(13));
    t.game.draw('binh');
    expect(t.view('chi').last).toEqual({ name: 'Bình', action: 'draw', card: null });
  });

  it('đủ 4 cặp là thắng ngay, lật bài người thắng và ghi lịch sử', () => {
    const t = started();
    t.set('binh', ...WAITING_TEN);
    t.game.discard('an', card(3));
    t.room.ghepMuoi.deck.push(card(10));
    t.game.draw('binh');
    const seen = t.view('chi');
    expect(seen.phase).toBe('done');
    expect(seen.winner).toBe('Bình');
    expect(seen.winnerHand).toHaveLength(8);
    expect(t.rooms.viewFor('chi')!.table!.history[0].title).toBe('Ván 1: Bình thắng');
    t.game.next('an');
    expect(t.view('chi').phase).toBe('waiting');
  });

  it('hết bài bốc thì xáo bài trên bàn lại', () => {
    const t = started();
    t.game.discard('an', card(3));
    t.room.ghepMuoi.deck = [];
    t.game.draw('binh');
    expect(t.view('binh').table).toEqual([]);
    expect(t.view('binh').hand).toHaveLength(8);
  });

  it('không ai bỏ lượt được: lượt chỉ qua khi chính người đó bỏ lá', () => {
    const t = started();
    t.game.discard('an', card(3));
    expect(() => t.game.discard('an', card(1))).toThrow('Chưa tới lượt bạn');
    expect(() => t.game.draw('chi')).toThrow('Chưa tới lượt bạn');
    jest.advanceTimersByTime(10 * DROP_MS);
    expect(t.view('binh').yourTurn).toBe(true);
    expect(t.game).not.toHaveProperty('skip');
  });

  it('khách rớt quá lâu thì rút khỏi ván, bài trộn lại vào bộ', () => {
    const t = started();
    t.game.discard('an', card(3));
    const before = t.room.ghepMuoi.deck.length;
    t.rooms.disconnect('binh');
    jest.advanceTimersByTime(DROP_MS);
    expect(t.view('chi').seats.map((s) => s.name)).toEqual(['An', 'Chi']);
    expect(t.view('chi').yourTurn).toBe(true);
    expect(t.room.ghepMuoi.deck).toHaveLength(before + 7);
  });

  it('cái rớt quá lâu thì hủy ván và nhả vai cái', () => {
    const t = started();
    t.rooms.disconnect('an');
    jest.advanceTimersByTime(DROP_MS);
    expect(t.view('binh').phase).toBe('waiting');
    expect(t.rooms.viewFor('binh')!.table!.cai.name).toBeNull();
  });

  it('đông người thì thêm bộ bài, quá 20 người thì ngồi xem', () => {
    const t = table();
    for (let i = 0; i < 19; i++) t.rooms.joinRoom(`k${i}`, t.code, `Khách ${i}`);
    t.game.deal('an');
    expect(t.view('an').seats).toHaveLength(20);
    expect(t.view('an').deckLeft).toBe(4 * 52 - (20 * 7 + 1));
    expect(t.view('k18').hand).toEqual([]);
  });

  it('chỉ cái được chia, và phải có thêm người', () => {
    const t = table();
    expect(() => t.game.deal('binh')).toThrow('Chỉ cái');
    t.rooms.leave('binh');
    t.rooms.leave('chi');
    expect(() => t.game.deal('an')).toThrow('Cần thêm ít nhất 1 người chơi');
  });
});
