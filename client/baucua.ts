// Màn Bầu Cua: 6 cửa, bát úp, ba xúc xắc và kết quả từng người.
import type { Socket } from 'socket.io-client';
import { BauCuaView, Face, FACE_NAMES, FACES } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';
import { announce, dropDice, liftBowl, rattle, stillBowl } from './animations';
import { $ } from './dom';
import { faceIcon } from './faces';
import { formatDelta, onClick, setResult, StakePicker, stakePicker } from './table-ui';
import { t } from './i18n';

let picker: StakePicker;

export function setupBauCua(socket: Socket, currentView: () => RoomView | null): void {
  picker = stakePicker($('bc-stakes'), () => undefined, 2);
  $('bc-faces').append(...FACES.map(faceButton));
  $('bc-faces').addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('button[data-face]');
    const round = currentView()?.table?.round;
    if (!button || round?.kind !== 'baucua') return;
    const face = button.dataset.face as Face;
    // Bấm lại đúng mức đang đặt là bỏ cửa; khác mức thì đổi sang mức mới.
    const amount = round.mine[face] === picker.value() ? 0 : picker.value();
    socket.emit('bc:bet', { face, amount });
  });
  onClick('bc-lock', () => {
    const round = currentView()?.table?.round;
    if (round?.kind === 'baucua') socket.emit('bc:ready', { ready: !round.ready });
  });
  onClick('bc-shake', () => socket.emit('bc:shake'));
  onClick('bc-force', () => socket.emit('bc:shake', { force: true }));
  onClick('bc-open', () => socket.emit('bc:open'));
  onClick('bc-next', () => socket.emit('bc:next'));
}

function faceButton(face: Face): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'face';
  button.dataset.face = face;
  const name = document.createElement('b');
  name.textContent = t(FACE_NAMES[face]);
  const mine = document.createElement('span');
  mine.className = 'face-mine';
  const others = document.createElement('small');
  others.className = 'face-others';
  button.append(faceIcon(face), name, mine, others);
  return button;
}

export function renderBauCua(
  view: RoomView,
  round: BauCuaView,
  previous: RoomView | null,
): void {
  const before = previous?.table?.round.kind === 'baucua' ? previous.table.round : null;
  const isCai = view.table!.cai.you;
  renderStage(round, before);
  renderFaces(round, isCai);
  renderReady(round, isCai);
  renderResults(view, round);

  $('bc-open').hidden = !isCai || round.phase !== 'shaken';
  $('bc-next').hidden = !isCai || round.phase !== 'opened';
  $('bc-stake-box').hidden = isCai || round.phase !== 'betting' || round.ready;

  $('bc-msg').textContent = message(view, round, isCai);
  const mine = round.players.find((p) => p.you);
  setResult($('bc-mine'), isCai ? round.caiResult : (mine?.result ?? null));
}

function message(view: RoomView, round: BauCuaView, isCai: boolean): string {
  if (round.phase === 'shaken') {
    return isCai ? t('Đã khóa cửa. Mở bát đi!') : t('Đã khóa cửa, chờ cái mở bát...');
  }
  if (round.phase === 'opened') {
    return round.dice!.map((d) => t(FACE_NAMES[d])).join(' · ');
  }
  if (!view.table!.cai.name) return t('Cần một người làm cái để lắc');
  if (isCai) {
    if (!round.players.length) return t('Chờ mọi người đặt cửa');
    return round.waiting.length ? t('Chờ mọi người chốt') : t('Chốt đủ rồi, bấm Lắc đi!');
  }
  return round.ready ? t('Đã chốt, chờ cái lắc') : t('Đặt cửa xong thì bấm Chốt');
}

// Người chơi bấm Chốt; cái thấy còn ai chưa chốt rồi mới lắc.
function renderReady(round: BauCuaView, isCai: boolean): void {
  const betting = round.phase === 'betting';
  const lock = $('bc-lock');
  lock.hidden = !betting || isCai;
  const empty = !Object.keys(round.mine).length;
  lock.textContent = round.ready
    ? t('Sửa lại')
    : empty
      ? t('Ván này không đặt')
      : t('Chốt');
  lock.classList.toggle('btn-primary', !round.ready);
  lock.classList.toggle('btn-outline', round.ready);

  const status = $('bc-ready');
  status.hidden = !betting || !round.voters;
  status.classList.toggle('done', !round.waiting.length);
  const progress = t('Đã chốt {a}/{b}', { a: round.readyCount, b: round.voters });
  status.textContent = round.waiting.length
    ? `${progress} · ${t('còn chờ: {a}', { a: round.waiting.join(', ') })}`
    : `${progress} ✓`;

  const hasBets = round.players.length > 0;
  $('bc-shake').hidden = !isCai || !betting;
  $<HTMLButtonElement>('bc-shake').disabled = !hasBets || round.waiting.length > 0;
  $('bc-force').hidden = !isCai || !betting || !hasBets || !round.waiting.length;
}

// Bát và xúc xắc chỉ đổi khi sang giai đoạn khác, để không cắt ngang hiệu ứng.
function renderStage(round: BauCuaView, before: BauCuaView | null): void {
  const bowl = $('bc-bowl');
  if (before?.phase === round.phase) return;

  const dice = (round.dice ?? []).map((face) => {
    const die = document.createElement('div');
    die.className = 'die';
    die.title = t(FACE_NAMES[face]);
    die.append(faceIcon(face));
    return die;
  });
  $('bc-dice').replaceChildren(...dice);

  if (round.phase === 'opened') {
    // Vào phòng khi bát đã mở thì không diễn lại.
    if (!before) {
      bowl.hidden = true;
      return;
    }
    dropDice(dice);
    liftBowl(bowl, () => {
      bowl.hidden = true;
    });
    return;
  }
  bowl.hidden = false;
  if (round.phase === 'shaken' && before) rattle(bowl);
  else stillBowl(bowl);
}

function renderFaces(round: BauCuaView, isCai: boolean): void {
  // Đã chốt thì khóa cửa của mình cho tới khi bấm Sửa lại.
  const open = round.phase === 'betting' && !isCai && !round.ready;
  $('bc-faces')
    .querySelectorAll<HTMLButtonElement>('button[data-face]')
    .forEach((button) => {
      const face = button.dataset.face as Face;
      const amount = round.mine[face];
      const hits = round.dice?.filter((d) => d === face).length ?? 0;
      button.disabled = !open;
      button.classList.toggle('picked', Boolean(amount));
      button.classList.toggle('hit', hits > 0);
      const mine = button.querySelector<HTMLElement>('.face-mine')!;
      mine.textContent = hits > 0 ? t('Ra {a} con', { a: hits }) : '';
      if (amount) mine.textContent = t('{a} điểm{b}', { a: amount, b: hits ? ` ×${hits}` : '' });
      button.querySelector<HTMLElement>('.face-others')!.textContent = round.players
        .filter((p) => !p.you && p.bets[face])
        .map((p) => `${p.name} ${p.bets[face]}`)
        .join(', ');
    });
}

function renderResults(view: RoomView, round: BauCuaView): void {
  const opened = round.phase === 'opened';
  const card = $('bc-result-card');
  const appearing = card.hidden && opened;
  card.hidden = !opened;
  if (!opened) return;
  // "Đã rời" là server đặt khi người đó không còn trong phòng.
  const rows = round.players.map((p) =>
    resultRow(p.name === 'Đã rời' ? t('Đã rời') : p.name, p.result ?? 0, p.bets),
  );
  rows.push(resultRow(t('Cái {a}', { a: view.table!.cai.name ?? '' }), round.caiResult ?? 0));
  $('bc-results').replaceChildren(...rows);
  if (appearing) announce(card);
}

function resultRow(
  name: string,
  delta: number,
  bets?: BauCuaView['mine'],
): HTMLLIElement {
  const li = document.createElement('li');
  const who = document.createElement('span');
  who.textContent = name;
  if (bets) {
    const detail = document.createElement('small');
    detail.textContent = Object.entries(bets)
      .map(([face, amount]) => `${t(FACE_NAMES[face as Face])} ${amount}`)
      .join(', ');
    who.append(detail);
  }
  const value = document.createElement('strong');
  value.textContent = t('{a} điểm', { a: formatDelta(delta) });
  value.className = delta > 0 ? 'plus' : delta < 0 ? 'minus' : '';
  li.append(who, value);
  return li;
}
