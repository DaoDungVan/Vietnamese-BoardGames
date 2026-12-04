// Bài trên tay người nhận, mỗi tụ một khung: úp để nặn, lá mới bay vào từ dưới xấp.
import type { Card, XdOwnHand, XiDachView } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';
import { dealIn } from './animations';
import { cardName, revealCard, squeezeCard } from './cards';
import { $ } from './dom';
import { flipOpen } from './flip';
import { onClick, pointsText } from './table-ui';
import { st, t } from './i18n';

interface Shown {
  card: Card;
  element: HTMLElement;
  open: boolean;
  flipping?: boolean;
}

interface Block {
  root: HTMLElement;
  title: HTMLElement;
  label: HTMLElement;
  row: HTMLElement;
  result: HTMLElement;
  cards: Shown[];
}

// Những tụ đang vẽ trên màn hình, để không dựng lại giữa lúc đang nặn.
const blocks = new Map<string, Block>();
let shownRound = '';
let current: XiDachView | null = null;

export function setupHand(): void {
  onClick('xd-reveal', revealAll);
}

const allCards = (): Shown[] => Array.from(blocks.values()).flatMap((b) => b.cards);

// Lật phắt từng lá còn úp, lệch nhau một nhịp. Điểm chỉ hiện khi lá đã lật.
export function revealAll(): void {
  const closed = allCards().filter((item) => !item.open && !item.flipping);
  closed.forEach((item, index) => {
    item.flipping = true;
    flipOpen(item.element, () => opened(item), index * 0.09);
  });
  renderControls();
}

function opened(item: Shown): void {
  revealCard(item.element, item.card);
  item.open = true;
  renderControls();
}

function element(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function createBlock(): Block {
  const root = element('div', 'own-hand');
  const head = element('h3', '');
  const title = element('span', '');
  const label = element('span', 'count');
  const row = element('div', 'hand');
  const result = element('p', 'own-result');
  head.append(title, label);
  root.append(head, row, result);
  $('xd-hands').append(root);
  return { root, title, label, row, result, cards: [] };
}

function titleOf(hand: XdOwnHand): string {
  if (!hand.bet) return t('Bài của cái');
  return t('{a}đặt {b} điểm', { a: hand.tu ? t('Tụ {a} · ', { a: hand.tu }) : '', b: hand.bet });
}

const sameCards = (block: Block, cards: Card[]): boolean =>
  block.cards.every((item, i) => cards[i] && cardName(item.card) === cardName(cards[i]));

function renderBlock(hand: XdOwnHand, several: boolean): void {
  let block = blocks.get(hand.id);
  if (block && !sameCards(block, hand.cards)) {
    block.root.remove();
    block = undefined;
  }
  if (!block) {
    block = createBlock();
    blocks.set(hand.id, block);
  }
  for (const card of hand.cards.slice(block.cards.length)) {
    const item: Shown = { card, element: element('div', ''), open: false };
    item.element = squeezeCard(card, () => opened(item));
    block.cards.push(item);
    block.row.append(item.element);
    dealIn(item.element);
  }
  block.title.textContent = titleOf(hand);
  block.root.classList.toggle('active', several && hand.turn);
  // Hai tụ thì ghi rõ tụ nào được mất bao nhiêu.
  block.result.textContent =
    several && hand.result ? t('Tụ {a} {b}', { a: hand.tu, b: pointsText(hand.result.delta) }) : '';
}

export function renderHand(view: RoomView, round: XiDachView): void {
  current = round;
  const key = `${view.code}:${round.round}`;
  if (key !== shownRound) {
    shownRound = key;
    blocks.clear();
    $('xd-hands').replaceChildren();
  }
  const dealt = round.hands.filter((hand) => hand.cards.length);
  const ids = new Set(dealt.map((hand) => hand.id));
  for (const [id, block] of blocks) {
    if (ids.has(id)) continue;
    block.root.remove();
    blocks.delete(id);
  }
  for (const hand of dealt) renderBlock(hand, dealt.length > 1);
  $('xd-mine').hidden = !dealt.length;
  renderControls();
}

// Phải coi hết bài của tụ đang tới lượt mới được rút hoặc dằn.
function renderControls(): void {
  const round = current;
  if (!round) return;
  let hidden = false;
  let activeHidden = false;
  for (const hand of round.hands) {
    const block = blocks.get(hand.id);
    if (!block) continue;
    const closed = block.cards.some((item) => !item.open);
    block.label.textContent = closed ? '?' : st(hand.label);
    hidden ||= closed;
    if (hand.turn) activeHidden = closed;
  }
  $('xd-reveal').hidden = !hidden;
  $('xd-peek-hint').hidden = !hidden;
  $('xd-draw').hidden = !round.yourTurn;
  $('xd-stand').hidden = !round.yourTurn || round.phase === 'dealer';
  $<HTMLButtonElement>('xd-draw').disabled = activeHidden || !round.canDraw;
  $<HTMLButtonElement>('xd-stand').disabled = activeHidden || !round.canStand;
  // Cái nặn xong bài mình mới khoe.
  $('xd-show').hidden = !round.canShow;
  $<HTMLButtonElement>('xd-show').disabled = hidden;
}
