// Lá bài: mặt, lưng, và kiểu "nặn" (kéo lớp úp xuống từ từ để hé bài).
import type { Card } from '../src/shared/games';
import { snapBack } from './animations';

const SUITS = ['♠', '♣', '♦', '♥'];
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
// Kéo quá phần này của chiều cao lá bài là lật hẳn.
const PEEK_DONE = 0.62;

export const cardName = (card: Card): string => `${RANKS[card.rank]}${SUITS[card.suit]}`;

function span(className: string, text: string): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  return element;
}

export function cardFace(card: Card): HTMLDivElement {
  const element = document.createElement('div');
  element.className = card.suit >= 2 ? 'pcard red' : 'pcard';
  element.setAttribute('aria-label', cardName(card));
  element.append(
    span('pcard-corner', `${RANKS[card.rank]}\n${SUITS[card.suit]}`),
    span('pcard-pip', SUITS[card.suit]),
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
