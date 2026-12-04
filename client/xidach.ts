// Màn Xì Dách: đặt điểm, xào, kinh bài, nặn bài, rút lá dưới, cái xét.
import type { Socket } from 'socket.io-client';
import type { XiDachView } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';
import { riffle } from './animations';
import { $ } from './dom';
import { lockTouch } from './flip';
import { onClick, setResult, StakePicker, stakePicker } from './table-ui';
import { renderHand, revealAll, setupHand } from './xidach-hand';
import { renderSeats } from './xidach-seats';
import { st, t } from './i18n';

// Vuốt qua lại đủ quãng này thì bài xòe một lần.
const SWIPE = 90;
let picker: StakePicker;
let picker2: StakePicker;
// Điểm đặt hiện có của mình, để nút "Thêm tụ 2" lấy theo tụ 1.
let myBets: number[] = [];

export function setupXiDach(socket: Socket, currentView: () => RoomView | null): void {
  // Nút mức điểm chỉ ghi số cho vừa một hàng.
  picker = stakePicker($('xd-stakes'), (amount) => socket.emit('xd:bet', { amount }), 0, true);
  picker2 = stakePicker(
    $('xd-stakes-2'),
    (amount) => socket.emit('xd:bet', { amount, tu: 1 }),
    0,
    true,
  );
  onClick('xd-add-tu', () => socket.emit('xd:bet', { amount: myBets[0], tu: 1 }));
  onClick('xd-drop-tu2', () => socket.emit('xd:bet', { amount: 0, tu: 1 }));
  onClick('xd-no-bet', () => socket.emit('xd:bet', { amount: 0 }));
  onClick('xd-shuffle', () => socket.emit('xd:shuffle'));
  onClick('xd-cut-btn', () =>
    socket.emit('xd:cut', { at: Number($<HTMLInputElement>('xd-cut-at').value) }),
  );
  onClick('xd-draw', () => socket.emit('xd:draw'));
  onClick('xd-stand', () => socket.emit('xd:stand'));
  onClick('xd-check-all', () => socket.emit('xd:check', {}));
  onClick('xd-skip', () => socket.emit('xd:skip'));
  onClick('xd-next', () => socket.emit('xd:next'));
  onClick('xd-show', () => socket.emit('xd:show'));
  $('xd-seats').addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('button[data-check]');
    if (button) socket.emit('xd:check', { id: button.dataset.check });
  });
  setupDeck(currentView);
  setupHand();
}

// Cái vuốt trên xấp bài để xào. Chỉ là hiệu ứng: server mới là bên xào thật.
function setupDeck(currentView: () => RoomView | null): void {
  const deck = $('xd-deck');
  let last: number | null = null;
  let travelled = 0;
  // Đang xào thì trang không được cuộn theo tay.
  lockTouch(deck, () => deck.classList.contains('swipeable'));
  deck.addEventListener('pointerdown', (e) => {
    if (!currentView()?.table?.cai.you) return;
    last = e.clientX;
    travelled = 0;
    deck.setPointerCapture(e.pointerId);
    riffle(deck);
  });
  deck.addEventListener('pointermove', (e) => {
    if (last === null) return;
    travelled += Math.abs(e.clientX - last);
    last = e.clientX;
    if (travelled < SWIPE) return;
    travelled = 0;
    riffle(deck);
  });
  const stop = (): void => {
    last = null;
  };
  deck.addEventListener('pointerup', stop);
  deck.addEventListener('pointercancel', stop);
}

export function renderXiDach(
  view: RoomView,
  round: XiDachView,
  previous: RoomView | null,
): void {
  const before = previous?.table?.round.kind === 'xidach' ? previous.table.round : null;
  const cai = view.table!.cai;
  myBets = round.myBets;
  picker.select(myBets[0] ?? 0);
  picker2.select(myBets[1] ?? 0);
  $('xd-stake-box').hidden = round.phase !== 'betting' || cai.you;
  $('xd-add-tu').hidden = myBets.length !== 1;
  $('xd-tu2').hidden = myBets.length < 2;
  $('xd-drop-tu2').hidden = myBets.length < 2;
  $('xd-no-bet').hidden = !myBets.length;

  const shuffling = round.phase === 'betting' && cai.you;
  $('xd-deck').hidden = !(shuffling || round.phase === 'cutting' || round.phase === 'playing');
  $('xd-deck').classList.toggle('swipeable', shuffling);
  $('xd-shuffle').hidden = !shuffling;
  $<HTMLButtonElement>('xd-shuffle').disabled = !round.seats.length;
  $('xd-cut').hidden = !round.youCut;
  $('xd-check-all').hidden = !round.canCheck;
  $('xd-skip').hidden = !round.canSkip;
  $('xd-next').hidden = !cai.you || round.phase !== 'done';
  if (round.phase === 'cutting' && before?.phase !== 'cutting') riffle($('xd-deck'));

  $('xd-msg').textContent = message(round, cai.you, Boolean(cai.name));
  renderHand(view, round);
  // Cái đã thấy bài mình ở khung "Bài của bạn"; hiện thêm ở đây là lộ trước khi nặn.
  // Chưa chia thì cũng ẩn, khỏi để khung trống.
  $('xd-dealer-cards').parentElement!.hidden = cai.you || !round.dealer.count;
  renderSeats(round);
  $('xd-seats-card').hidden = round.phase === 'betting';
  $('xd-shown-note').hidden = !(cai.you && round.dealer.shown);

  // Cả hai tụ có kết quả rồi mới cộng.
  const settled = round.hands.length > 0 && round.hands.every((h) => h.result);
  const total = settled ? round.hands.reduce((sum, h) => sum + h.result!.delta, 0) : null;
  setResult($('xd-my-result'), cai.you ? round.dealer.result : total);
  // Hết ván thì lật hết, không cần nặn nữa.
  if (round.phase === 'done') revealAll();
}

function message(round: XiDachView, isCai: boolean, hasCai: boolean): string {
  switch (round.phase) {
    case 'betting':
      if (!hasCai) return t('Cần một người làm cái để chia bài');
      if (isCai) {
        return round.seats.length
          ? t('Vuốt qua lại trên xấp bài để xào, rồi đưa kinh')
          : t('Chờ mọi người đặt điểm');
      }
      return round.myBets.length
        ? t('Bạn đặt {a} điểm, chờ cái chia', { a: round.myBets.join(' + ') })
        : t('Đặt điểm để vào ván');
    case 'cutting':
      return round.youCut
        ? t('Mời bạn kinh bài: kéo thanh chọn chỗ cắt (10 giây)')
        : t('{a} đang kinh bài...', { a: round.cutter ?? t('Người chơi') });
    case 'playing':
      if (!round.yourTurn) return t('Tới lượt {a}', { a: st(round.turn ?? '') });
      return round.hands.length > 1
        ? t('Tới lượt tụ {a} của bạn!', { a: round.hands.find((h) => h.turn)?.tu ?? 1 })
        : t('Tới lượt bạn!');
    case 'dealer':
      if (isCai) {
        return round.canCheck
          ? t('Xét từng tụ, xét hết, hoặc rút thêm')
          : t('Chưa đủ 15 điểm, rút thêm');
      }
      return t('Cái {a} đang rút và xét bài', { a: st(round.turn ?? '') });
    case 'done':
      return isCai ? t('Hết ván. Xem xong thì bấm Ván mới') : t('Hết ván. Chờ cái mở ván mới');
  }
}
