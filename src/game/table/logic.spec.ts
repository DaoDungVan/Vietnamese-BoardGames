import type { Card, Face } from '../../shared/games';
import { netOf, rollDice } from './baucua.logic';
import {
  canTakeMore,
  compareHands,
  createDeck,
  cutDeck,
  handKind,
  handLabel,
  handPoints,
  oldEnough,
  shuffle,
} from './xidach.logic';

// "A", "10", "K"... chất không ảnh hưởng điểm.
const hand = (...ranks: (number | 'A' | 'J' | 'Q' | 'K')[]): Card[] =>
  ranks.map((r) => ({
    rank: r === 'A' ? 1 : r === 'J' ? 11 : r === 'Q' ? 12 : r === 'K' ? 13 : r,
    suit: 0,
  }));

describe('bầu cua', () => {
  it('ra n con thì thắng n lần mức đặt, không ra thì thua mức đó', () => {
    const dice: Face[] = ['cua', 'cua', 'nai'];
    expect(netOf({ cua: 5, nai: 2, ga: 10 }, dice)).toBe(2);
    expect(netOf({ tom: 5 }, dice)).toBe(-5);
    expect(netOf({ cua: 5, bau: 10 }, dice)).toBe(0);
  });

  it('lắc 3 xúc xắc theo nguồn ngẫu nhiên được đưa vào', () => {
    const values = [0, 0.5, 0.999];
    expect(rollDice(() => values.shift()!)).toEqual(['bau', 'ca', 'nai']);
  });
});

describe('điểm xì dách', () => {
  it('lá A theo số lá trên tay', () => {
    expect(handPoints(hand('A', 5))).toBe(16);
    expect(handPoints(hand('A', 5, 6))).toBe(21);
    expect(handPoints(hand('A', 9, 8))).toBe(18);
    expect(handPoints(hand('A', 'A', 9))).toBe(20);
    expect(handPoints(hand('A', 2, 3, 4))).toBe(10);
    expect(handPoints(hand('J', 'Q', 'K'))).toBe(30);
  });

  it('nhận ra các loại bài', () => {
    expect(handKind(hand('A', 'A'))).toBe('xibang');
    expect(handKind(hand('A', 'K'))).toBe('xidach');
    expect(handKind(hand('A', 10))).toBe('xidach');
    expect(handKind(hand(2, 3, 4, 5, 6))).toBe('ngulinh');
    expect(handKind(hand('K', 'Q', 5))).toBe('quac');
    expect(handKind(hand('K', 'Q', 'A', 'A', 'A'))).toBe('quac');
    expect(handLabel(hand('K', 7))).toBe('17 điểm');
  });

  it('đủ tuổi và được rút thêm', () => {
    expect(oldEnough(hand(10, 5), 16)).toBe(false);
    expect(oldEnough(hand(10, 5), 15)).toBe(true);
    expect(oldEnough(hand(2, 2, 2, 2, 2), 16)).toBe(true);
    expect(canTakeMore(hand(10, 5))).toBe(true);
    expect(canTakeMore(hand('A', 'K'))).toBe(false);
    expect(canTakeMore(hand(10, 8, 5))).toBe(false);
    expect(canTakeMore(hand(2, 2, 2, 2, 2))).toBe(false);
  });

  it.each([
    ['xì bàng thắng xì dách, gấp 2', hand('A', 'A'), hand('A', 'K'), 'win', 2],
    ['xì dách thắng ngũ linh, gấp 2', hand('A', 'K'), hand(2, 2, 3, 3, 4), 'win', 2],
    ['cái ngũ linh ăn gấp 2', hand(10, 'K'), hand(2, 2, 3, 3, 4), 'lose', 2],
    ['cùng ngũ linh thì điểm nhỏ thắng', hand(2, 2, 2, 3, 3), hand(2, 2, 3, 3, 4), 'win', 2],
    ['điểm cao hơn thắng', hand(10, 9), hand(10, 8), 'win', 1],
    ['bằng điểm là huề', hand(10, 9), hand('K', 9), 'push', 1],
    ['cùng quắc là huề', hand(10, 9, 8), hand('K', 9, 5), 'push', 1],
    ['người chơi quắc thì thua', hand(10, 9, 8), hand('K', 7), 'lose', 1],
    ['cái quắc thì người chơi thắng', hand(10, 7), hand('K', 9, 5), 'win', 1],
    ['cùng xì dách là huề', hand('A', 'K'), hand('A', 'Q'), 'push', 1],
  ])('%s', (_, player, dealer, outcome, times) => {
    expect(compareHands(player, dealer)).toEqual({ outcome, times });
  });
});

describe('bộ bài', () => {
  it('một bộ 52 lá khác nhau, hai bộ 104 lá', () => {
    const deck = createDeck(1);
    expect(new Set(deck.map((c) => `${c.rank}-${c.suit}`)).size).toBe(52);
    expect(createDeck(2)).toHaveLength(104);
  });

  it('xào không mất lá, kinh bài đổi thật thứ tự', () => {
    const deck = createDeck(1);
    const mixed = shuffle(deck, () => 0.3);
    expect(mixed).toHaveLength(52);
    expect(new Set(mixed)).toEqual(new Set(deck));
    expect(cutDeck(deck, 50)).toEqual([...deck.slice(26), ...deck.slice(0, 26)]);
    // Kinh sát mép vẫn phải chuyển ít nhất một lá.
    expect(cutDeck(deck, 1)[0]).toBe(deck[1]);
    expect(cutDeck(deck, 99)[0]).toBe(deck[51]);
  });
});
