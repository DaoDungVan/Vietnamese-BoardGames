// Bài của cái và của cả bàn. Bài chưa lật chỉ thấy lưng và số lá.
import type { Card, XdSeatView, XiDachView } from '../src/shared/games';
import { cardBack, cardFace } from './cards';
import { $ } from './dom';
import { pointsText } from './table-ui';
import { st, t } from './i18n';

const row = (cards: Card[] | null, count: number): HTMLElement[] =>
  cards ? cards.map(cardFace) : Array.from({ length: count }, cardBack);

function text(tag: string, className: string, value: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = value;
  return element;
}

function seatStatus(seat: XdSeatView, round: XiDachView): string {
  // Tên bài một bên, điểm được mất một bên, khỏi lẫn "18 điểm" với điểm đặt.
  if (seat.result) {
    const points = /^(\d+) điểm$/.exec(seat.result.label);
    const label = points ? t('Bài {a}', { a: points[1] }) : st(seat.result.label);
    return `${label} · ${pointsText(seat.result.delta)}`;
  }
  if (round.phase === 'betting') return t('Đã đặt');
  if (!seat.online) return t('Rớt mạng');
  if (seat.turn) return t('Đang tới lượt');
  return seat.stood ? t('Đã dằn') : t('Đang chờ');
}

function seatItem(seat: XdSeatView, round: XiDachView): HTMLElement {
  const li = document.createElement('li');
  li.classList.toggle('turn', seat.turn);
  const head = text('div', 'seat-head', '');
  head.append(
    text(
      'b',
      '',
      `${seat.name}${seat.tu ? t(' · tụ {a}', { a: seat.tu }) : ''}${seat.you ? t(' (bạn)') : ''}`,
    ),
    text('span', 'seat-bet', t('{a} điểm', { a: seat.bet })),
  );
  const hand = text('div', 'hand small', '');
  // Bài của mình ở đây để úp cho tới khi có kết quả, kẻo lộ trước khi nặn.
  const hidden = seat.you && !seat.result && round.phase !== 'done';
  hand.append(...row(hidden ? null : seat.cards, seat.count));
  const tone = seat.result ? `seat-status ${seat.result.outcome}` : 'seat-status';
  li.append(head, hand, text('span', tone, seatStatus(seat, round)));
  if (round.canCheck && !seat.result) {
    const button = text('button', 'btn btn-primary seat-check', t('Xét')) as HTMLButtonElement;
    button.type = 'button';
    button.dataset.check = seat.id;
    li.append(button);
  }
  return li;
}

export function renderSeats(round: XiDachView): void {
  const { dealer } = round;
  $('xd-dealer-cards').replaceChildren(...row(dealer.cards, dealer.count));
  const count = dealer.count ? t('{a} lá', { a: dealer.count }) : '';
  $('xd-dealer-label').textContent = dealer.label ? st(dealer.label) : count;
  const seats = round.seats.map((seat) => seatItem(seat, round));
  if (!seats.length) seats.push(text('li', 'hint', t('Chưa ai đặt điểm')));
  $('xd-seats').replaceChildren(...seats);
}
