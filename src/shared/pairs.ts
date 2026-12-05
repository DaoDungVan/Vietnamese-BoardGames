// Ghép Mười: lá nào ghép được với lá nào. Dùng ở cả server (xét thắng, kiểm nước
// đi) và trình duyệt (xếp bài trên tay, tô lá ăn được).
import type { Card } from './games';

// A+9, 2+8, 3+7, 4+6, 5+5; 10 ghép J, Q hoặc K. J, Q, K không ghép với nhau.
export function canPair(a: number, b: number): boolean {
  if (a === 10) return b > 10;
  if (b === 10) return a > 10;
  return a + b === 10;
}

export interface Arranged {
  pairs: [Card, Card][];
  singles: Card[];
}

// Ghép được nhiều cặp nhất. Mỗi nhóm (A-9, ..., 10 với JQK) tách rời nhau và lá
// bên này ghép được với mọi lá bên kia, nên ghép dần từng lá là đủ.
export function arrange(cards: readonly Card[]): Arranged {
  const pairs: [Card, Card][] = [];
  const singles: Card[] = [];
  for (const card of cards) {
    const at = singles.findIndex((other) => canPair(other.rank, card.rank));
    if (at < 0) singles.push(card);
    else pairs.push([singles.splice(at, 1)[0], card]);
  }
  return { pairs, singles };
}

export const pairCount = (cards: readonly Card[]): number => arrange(cards).pairs.length;

// Lấy thêm lá này thì có thêm được một cặp không.
export const isUseful = (hand: readonly Card[], card: Card): boolean =>
  pairCount([...hand, card]) > pairCount(hand);

export const sameCard = (a: Card, b: Card): boolean => a.rank === b.rank && a.suit === b.suit;
