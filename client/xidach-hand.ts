// Bài trên tay người nhận: úp để nặn, lá mới bay vào từ dưới xấp.
import type { Card, XiDachView } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';
import { dealIn, flipCard } from './animations';
import { cardName, revealCard, squeezeCard } from './cards';
import { $ } from './dom';
import { onClick } from './table-ui';

// Những lá đang vẽ trên màn hình, để không dựng lại giữa lúc đang nặn.
let shown: { card: Card; element: HTMLElement; open: boolean; flipping?: boolean }[] = [];
let shownRound = '';
let current: XiDachView | null = null;

export function setupHand(): void {
  onClick('xd-reveal', revealAll);
}

// Lật phắt từng lá còn úp, lệch nhau một nhịp. Điểm chỉ hiện khi lá đã lật.
export function revealAll(): void {
  const closed = shown.filter((item) => !item.open && !item.flipping);
  closed.forEach((item, index) => {
    item.flipping = true;
    flipCard(
      item.element,
      () => {
        revealCard(item.element, item.card);
        item.open = true;
        renderControls();
      },
      index * 0.09,
    );
  });
  renderControls();
}

export function renderHand(view: RoomView, round: XiDachView): void {
  current = round;
  const key = `${view.code}:${round.round}`;
  const stale =
    key !== shownRound ||
    shown.some((item, i) => cardName(item.card) !== (round.hand[i] && cardName(round.hand[i])));
  if (stale) {
    shown = [];
    shownRound = key;
    $('xd-hand').replaceChildren();
  }
  for (const card of round.hand.slice(shown.length)) {
    const item = { card, element: null as unknown as HTMLElement, open: false };
    item.element = squeezeCard(card, () => {
      item.open = true;
      renderControls();
    });
    shown.push(item);
    $('xd-hand').append(item.element);
    dealIn(item.element);
  }
  $('xd-mine').hidden = !round.hand.length;
  renderControls();
}

// Phải coi hết bài mới thấy điểm và mới rút hoặc dằn.
function renderControls(): void {
  const round = current;
  if (!round) return;
  const hidden = shown.some((item) => !item.open);
  $('xd-hand-label').textContent = hidden ? '?' : round.handLabel;
  $('xd-reveal').hidden = !hidden;
  $('xd-peek-hint').hidden = !hidden;
  $('xd-draw').hidden = !round.yourTurn;
  $('xd-stand').hidden = !round.yourTurn || (round.phase === 'dealer');
  $<HTMLButtonElement>('xd-draw').disabled = hidden || !round.canDraw;
  $<HTMLButtonElement>('xd-stand').disabled = hidden || !round.canStand;
}
