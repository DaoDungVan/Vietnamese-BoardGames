// Luật xì dách thuần: bộ bài, xào, kinh bài, tính điểm và so bài.
import type { Card } from '../../shared/games';
import type { Rng } from '../loto.logic';

export const PLAYER_MIN = 16;
export const DEALER_MIN = 15;
export const MAX_CARDS = 5;

export function createDeck(decks: number): Card[] {
  const cards: Card[] = [];
  for (let d = 0; d < decks; d++) {
    for (let suit = 0; suit < 4; suit++) {
      for (let rank = 1; rank <= 13; rank++) cards.push({ rank, suit });
    }
  }
  return cards;
}

// Xào kiểu Fisher-Yates. Phần tử đầu là lá trên cùng, cuối là lá dưới cùng.
export function shuffle(cards: Card[], rng: Rng): Card[] {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Kinh bài: nhấc phần trên đặt xuống dưới. percent 1..99 là chỗ cắt.
export function cutDeck(cards: Card[], percent: number): Card[] {
  const at = Math.min(
    cards.length - 1,
    Math.max(1, Math.round((cards.length * percent) / 100)),
  );
  return [...cards.slice(at), ...cards.slice(0, at)];
}

// Lá A đổi giá theo số lá trên tay: 2 lá tính 11, 3 lá tính 1 hoặc 10, 4-5 lá tính 1.
export function handPoints(cards: readonly Card[]): number {
  const aces = cards.filter((c) => c.rank === 1).length;
  const rest = cards
    .filter((c) => c.rank !== 1)
    .reduce((sum, c) => sum + Math.min(c.rank, 10), 0);
  if (cards.length === 2) return rest + aces * 11;
  if (cards.length !== 3) return rest + aces;
  // 3 lá: chọn cách tính A cho điểm cao nhất mà không quá 21.
  let best = rest + aces;
  for (let tens = 1; tens <= aces; tens++) {
    const total = rest + tens * 10 + (aces - tens);
    if (total <= 21) best = total;
  }
  return best;
}

export type HandKind = 'quac' | 'normal' | 'ngulinh' | 'xidach' | 'xibang';

const ORDER: Record<HandKind, number> = {
  quac: 0,
  normal: 1,
  ngulinh: 2,
  xidach: 3,
  xibang: 4,
};

export function handKind(cards: readonly Card[]): HandKind {
  if (cards.length === 2) {
    const aces = cards.filter((c) => c.rank === 1).length;
    if (aces === 2) return 'xibang';
    if (aces === 1 && cards.some((c) => c.rank >= 10)) return 'xidach';
  }
  if (handPoints(cards) > 21) return 'quac';
  return cards.length === MAX_CARDS ? 'ngulinh' : 'normal';
}

// Xì bàng, xì dách: lật ngay, ăn gấp đôi.
export const isBlackjack = (cards: readonly Card[]): boolean =>
  ORDER[handKind(cards)] >= ORDER.xidach;

export function handLabel(cards: readonly Card[]): string {
  if (!cards.length) return '';
  const kind = handKind(cards);
  const points = handPoints(cards);
  if (kind === 'xibang') return 'Xì bàng';
  if (kind === 'xidach') return 'Xì dách';
  if (kind === 'ngulinh') return `Ngũ linh ${points}`;
  if (kind === 'quac') return `Quắc ${points}`;
  return `${points} điểm`;
}

// Đủ tuổi: được dằn (người chơi) hoặc được xét (cái).
export const oldEnough = (cards: readonly Card[], min: number): boolean =>
  cards.length >= MAX_CARDS || isBlackjack(cards) || handPoints(cards) >= min;

export const canTakeMore = (cards: readonly Card[]): boolean =>
  cards.length < MAX_CARDS && handPoints(cards) <= 21 && !isBlackjack(cards);

export interface Comparison {
  // Nhìn từ phía người chơi.
  outcome: 'win' | 'lose' | 'push';
  times: 1 | 2;
}

export function compareHands(player: readonly Card[], dealer: readonly Card[]): Comparison {
  const a = handKind(player);
  const b = handKind(dealer);
  let diff = ORDER[a] - ORDER[b];
  if (diff === 0) {
    // Cùng ngũ linh: điểm nhỏ hơn thắng. Cùng điểm thường: điểm lớn hơn thắng.
    if (a === 'ngulinh') diff = handPoints(dealer) - handPoints(player);
    else if (a === 'normal') diff = handPoints(player) - handPoints(dealer);
  }
  if (diff === 0) return { outcome: 'push', times: 1 };
  const winner = diff > 0 ? a : b;
  return {
    outcome: diff > 0 ? 'win' : 'lose',
    times: ORDER[winner] >= ORDER.ngulinh ? 2 : 1,
  };
}
