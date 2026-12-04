// Lá bài: mặt giống bài giấy thật, lưng in 美風, và kiểu "nặn" (kéo lớp úp xuống
// từ từ để hé bài).
import type { Card } from '../src/shared/games';
import { snapBack } from './animations';

// ︎: bắt hiện ký tự chữ, kẻo iPhone đổi thành emoji.
const SUITS = ['♠', '♣', '♦', '♥'].map((s) => `${s}︎`);
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
// Kéo quá phần này của chiều cao lá bài là lật hẳn.
const PEEK_DONE = 0.62;

type Spot = [number, number];
const SIX: Spot[] = [[0, 0], [100, 0], [0, 50], [100, 50], [0, 100], [100, 100]];
const EIGHT: Spot[] = [[0, 0], [100, 0], [0, 33], [100, 33], [0, 67], [100, 67], [0, 100], [100, 100]];
const FOUR: Spot[] = [[0, 0], [100, 0], [0, 100], [100, 100]];
// Vị trí các chấm trên lá 2-10, tính theo phần trăm của vùng giữa.
const PIPS: Record<number, Spot[]> = {
  2: [[50, 0], [50, 100]],
  3: [[50, 0], [50, 50], [50, 100]],
  4: FOUR,
  5: [...FOUR, [50, 50]],
  6: SIX,
  7: [...SIX, [50, 25]],
  8: [...SIX, [50, 25], [50, 75]],
  9: [...EIGHT, [50, 50]],
  10: [...EIGHT, [50, 17], [50, 83]],
};

// Hình trên đầu lá J, Q, K.
const CROWNS: Record<number, string> = {
  11: '<path d="M8 28c2-14 14-22 30-20-8 2-11 6-12 10 6-1 11 2 14 10z"/><rect x="8" y="30" width="32" height="6" rx="2"/>',
  12: '<path d="M8 30 5 12l10 8 9-14 9 14 10-8-3 18z"/><rect x="8" y="32" width="32" height="5" rx="2"/><circle cx="24" cy="5" r="3"/>',
  13: '<path d="M6 30V10l9 9 6-13h6l6 13 9-9v20z"/><rect x="6" y="32" width="36" height="7" rx="2"/><path d="M22 0h4v4h4v4h-8z"/>',
};

export const cardName = (card: Card): string => `${RANKS[card.rank]}${SUITS[card.suit]}`;

function span(className: string, text: string): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  return element;
}

function middle(card: Card): HTMLElement {
  const suit = SUITS[card.suit];
  if (card.rank === 1) return span('pcard-ace', suit);
  if (card.rank > 10) {
    const court = span('pcard-court', '');
    court.innerHTML = `<svg viewBox="0 0 48 40" aria-hidden="true">${CROWNS[card.rank]}</svg>`;
    court.append(span('court-letter', RANKS[card.rank]), span('court-suit', suit));
    return court;
  }
  const area = span('pcard-pips', '');
  for (const [x, y] of PIPS[card.rank]) {
    const pip = span(y > 50 ? 'pip flip' : 'pip', suit);
    pip.style.left = `${x}%`;
    pip.style.top = `${y}%`;
    area.append(pip);
  }
  return area;
}

export function cardFace(card: Card): HTMLDivElement {
  const element = document.createElement('div');
  element.className = card.suit >= 2 ? 'pcard red' : 'pcard';
  element.setAttribute('aria-label', cardName(card));
  const corner = `${RANKS[card.rank]}\n${SUITS[card.suit]}`;
  element.append(
    span('pcard-corner', corner),
    span('pcard-corner bottom', corner),
    middle(card),
    // Lá nhỏ ở danh sách bàn chỉ hiện một chấm lớn cho dễ nhìn.
    span('pcard-solo', SUITS[card.suit]),
  );
  return element;
}

export function cardBack(): HTMLDivElement {
  const element = document.createElement('div');
  element.className = 'pcard back';
  element.setAttribute('aria-label', 'Lá bài úp');
  return element;
}

// Mặt bài nằm dưới, lớp úp nằm trên; kéo lớp úp xuống để nặn.
export function squeezeCard(card: Card, onRevealed: () => void): HTMLDivElement {
  const element = cardFace(card);
  element.classList.add('squeeze');
  element.removeAttribute('aria-label');
  const cover = document.createElement('div');
  cover.className = 'cover';
  element.append(cover);

  let start: number | null = null;
  const height = (): number => element.offsetHeight || 1;
  cover.addEventListener('pointerdown', (e) => {
    start = e.clientY;
    cover.setPointerCapture(e.pointerId);
  });
  cover.addEventListener('pointermove', (e) => {
    if (start === null) return;
    const pulled = Math.max(0, e.clientY - start);
    cover.style.transform = `translateY(${pulled}px)`;
    if (pulled < height() * PEEK_DONE) return;
    start = null;
    revealCard(element, card);
    onRevealed();
  });
  const release = (): void => {
    if (start === null) return;
    start = null;
    snapBack(cover);
  };
  cover.addEventListener('pointerup', release);
  cover.addEventListener('pointercancel', release);
  return element;
}

export function revealCard(element: HTMLElement, card: Card): void {
  element.querySelector('.cover')?.remove();
  element.classList.remove('squeeze');
  element.setAttribute('aria-label', cardName(card));
}
