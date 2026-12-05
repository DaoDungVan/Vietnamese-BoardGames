// Màn Ghép Mười: cái chia, chạm lá sáng trên bàn để ăn hoặc bốc, chọn 1 lá để bỏ.
import type { Socket } from 'socket.io-client';
import { Card, GM_PAIRS_TO_WIN, GmView } from '../src/shared/games';
import { isUseful, sameCard } from '../src/shared/pairs';
import type { RoomView } from '../src/shared/protocol';
import { bringIntoView, dealIn } from './animations';
import { cardFace, cardName } from './cards';
import { $ } from './dom';
import { onClick } from './table-ui';
import { t } from './i18n';

// Lá đang chọn để bỏ: bấm hai nhịp cho khỏi bỏ nhầm.
let picked: Card | null = null;

const cardOf = (target: EventTarget | null): Card | null => {
  const button = (target as HTMLElement).closest<HTMLButtonElement>('button[data-rank]');
  if (!button || button.disabled) return null;
  return { rank: Number(button.dataset.rank), suit: Number(button.dataset.suit) };
};

export function setupGhepMuoi(socket: Socket, currentView: () => RoomView | null): void {
  onClick('gm-deal', () => socket.emit('gm:deal'));
  onClick('gm-draw', () => socket.emit('gm:draw'));
  onClick('gm-skip', () => socket.emit('gm:skip'));
  onClick('gm-next', () => socket.emit('gm:next'));
  onClick('gm-discard', () => {
    if (picked) socket.emit('gm:discard', picked);
    picked = null;
  });
  $('gm-table').addEventListener('click', (e) => {
    const card = cardOf(e.target);
    if (card) socket.emit('gm:take', card);
  });
  $('gm-hand').addEventListener('click', (e) => {
    const card = cardOf(e.target);
    const round = currentView()?.table?.round;
    if (!card || round?.kind !== 'ghepmuoi') return;
    picked = picked && sameCard(picked, card) ? null : card;
    renderMine(round);
  });
}

function cardButton(card: Card, enabled: boolean, className = ''): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `gm-card ${className}`.trim();
  button.disabled = !enabled;
  button.dataset.rank = String(card.rank);
  button.dataset.suit = String(card.suit);
  button.setAttribute('aria-label', cardName(card));
  button.append(cardFace(card));
  return button;
}

// pairs cặp đầu danh sách đứng chung ô, lá lẻ đứng riêng.
function grouped(items: HTMLElement[], pairs: number): HTMLElement[] {
  const groups = Array.from({ length: pairs }, (_, i) => {
    const pair = document.createElement('div');
    pair.className = 'gm-pair';
    pair.append(items[i * 2], items[i * 2 + 1]);
    return pair;
  });
  return [...groups, ...items.slice(pairs * 2)];
}

function renderMine(round: GmView): void {
  const choosing = round.yourTurn && round.step === 'discard';
  if (!choosing || !round.hand.some((c) => picked && sameCard(c, picked))) picked = null;
  // Hai bộ bài có thể có hai lá giống hệt nhau: chỉ tô một lá.
  let marked = false;
  const buttons = round.hand.map((card) => {
    const selected = !marked && picked !== null && sameCard(card, picked);
    if (selected) marked = true;
    return cardButton(card, choosing, selected ? 'selected' : '');
  });
  $('gm-hand').replaceChildren(...grouped(buttons, round.pairs));
  $('gm-pairs').textContent = t('{a}/{b} cặp', { a: round.pairs, b: GM_PAIRS_TO_WIN });
  $('gm-discard').hidden = !choosing;
  $<HTMLButtonElement>('gm-discard').disabled = !picked;
}

function renderTableCards(round: GmView): void {
  const picking = round.yourTurn && round.step === 'pick';
  // Lá ăn được đứng đầu, còn lại xếp theo số cho dễ tìm.
  const useful = (card: Card): boolean => picking && isUseful(round.hand, card);
  const cards = [...round.table].sort(
    (a, b) => Number(useful(b)) - Number(useful(a)) || a.rank - b.rank || a.suit - b.suit,
  );
  // Đánh dấu lá vừa bỏ ra.
  const fresh = round.last?.action === 'discard' ? round.last.card : null;
  const latest = fresh ? cards.findIndex((card) => sameCard(card, fresh)) : -1;
  $('gm-table').replaceChildren(
    ...cards.map((card, i) => {
      const classes = [useful(card) ? 'useful' : '', i === latest ? 'latest' : ''].join(' ');
      return cardButton(card, useful(card), classes);
    }),
  );
  $('gm-table-count').textContent = String(round.table.length);
  $('gm-deck-left').textContent = t('Bộ bài còn {a} lá', { a: round.deckLeft });
  $('gm-draw').hidden = !round.canDraw;
}

// Quá số này thì danh sách thành một hàng vuốt ngang, khỏi đẩy bài xuống dưới.
const MANY_SEATS = 10;

function renderSeats(round: GmView): void {
  const list = $('gm-seats');
  list.classList.toggle('many', round.seats.length > MANY_SEATS);
  list.replaceChildren(
    ...round.seats.map((seat) => {
      const li = document.createElement('li');
      li.classList.toggle('turn', seat.turn);
      li.classList.toggle('offline', !seat.online);
      const name = document.createElement('b');
      name.textContent = seat.name;
      const count = document.createElement('span');
      count.textContent = String(seat.count);
      count.title = t('{a} lá', { a: seat.count });
      li.append(name, count);
      return li;
    }),
  );
  // Hàng vuốt ngang thì kéo người đang đi vào giữa.
  const active = list.querySelector<HTMLElement>('li.turn');
  if (active) list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
}

function message(round: GmView, isCai: boolean, hasCai: boolean): string {
  if (round.phase === 'waiting') {
    if (!hasCai) return t('Cần một người làm cái để chia bài');
    return isCai ? t('Mọi người vào đủ thì bấm Chia bài') : t('Chờ cái chia bài');
  }
  if (round.phase === 'done') return t('{a} thắng ván này!', { a: round.winner! });
  if (!round.yourTurn) {
    const waiting = t('Tới lượt {a}', { a: round.turn! });
    const playing = round.seats.some((seat) => seat.you);
    return playing ? waiting : t('Bạn đang xem, ván sau vào chơi. {a}', { a: waiting });
  }
  if (round.step === 'discard') return t('Chọn 1 lá để bỏ ra bàn');
  return round.canDraw
    ? t('Tới lượt bạn! Bàn không có lá cần, bốc 1 lá')
    : t('Tới lượt bạn! Chạm lá sáng trên bàn để ăn');
}

function lastMove(round: GmView): string {
  const { last } = round;
  if (!last || round.phase !== 'playing') return '';
  if (last.action === 'draw') return t('{a} vừa bốc 1 lá', { a: last.name });
  const values = { a: last.name, b: cardName(last.card!) };
  return last.action === 'take' ? t('{a} vừa ăn {b}', values) : t('{a} vừa bỏ {b}', values);
}

export function renderGhepMuoi(view: RoomView, round: GmView, previous: RoomView | null): void {
  const cai = view.table!.cai;
  $('gm-msg').textContent = message(round, cai.you, Boolean(cai.name));
  $('gm-last').textContent = lastMove(round);
  renderSeats(round);

  $('gm-deal').hidden = !round.canDeal;
  $('gm-skip').hidden = !round.canSkip;
  $('gm-next').hidden = !cai.you || round.phase !== 'done';

  $('gm-winner').hidden = !round.winnerHand;
  const winning = (round.winnerHand ?? []).map(cardFace);
  $('gm-winner-hand').replaceChildren(...(winning.length ? grouped(winning, GM_PAIRS_TO_WIN) : []));

  $('gm-table-card').hidden = round.phase !== 'playing';
  renderTableCards(round);
  // Hết ván người thắng đã được lật ở trên, khỏi hiện bài mình lần nữa.
  $('gm-mine').hidden = !round.hand.length || round.phase !== 'playing';
  renderMine(round);

  const before = previous?.table?.round;
  // Vừa tới lượt thì đưa lời nhắc, bài mình và bài bàn vào màn hình.
  if (round.yourTurn && before?.kind === 'ghepmuoi' && !before.yourTurn) {
    const last = round.step === 'pick' ? $('gm-table-card') : $('gm-mine');
    bringIntoView($('gm-area'), last);
  }
  const dealt = before?.kind === 'ghepmuoi' && before.phase === 'waiting' && round.hand.length;
  if (dealt) $('gm-hand').querySelectorAll<HTMLElement>('.pcard').forEach(dealIn);
}
