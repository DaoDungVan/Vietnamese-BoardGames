// Vẽ màn chơi. Chỉ cập nhật phần thay đổi để animation không bị cắt ngang.
import type { RoomView } from '../src/shared/protocol';
import { announce, bounceMark, popNumber, pulse } from './animations';
import { $ } from './dom';
import { buildSheet } from './sheet';
import { st, t } from './i18n';

const RECENT = 8;

export function renderGame(view: RoomView, previous: RoomView | null): void {
  renderCaller(view, previous);
  renderPause(view);
  renderSheets(view, previous);
  renderResult(view, previous);
}

function boardCells(): HTMLElement[] {
  const board = $('board');
  if (!board.children.length) {
    for (let n = 1; n <= 90; n++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.textContent = String(n);
      board.appendChild(cell);
    }
  }
  return Array.from(board.children) as HTMLElement[];
}

function renderCaller(view: RoomView, previous: RoomView | null): void {
  $('current').textContent = view.latest === null ? '--' : String(view.latest);
  $('notes').textContent = view.notes.map(st).join(' · ');
  $('called-count').textContent = `${view.history.length}/90`;

  const called = new Set(view.history);
  const cells = boardCells();
  cells.forEach((cell, index) => {
    cell.classList.toggle('called', called.has(index + 1));
    cell.classList.toggle('latest', index + 1 === view.latest);
  });

  if (view.latest === previous?.latest && $('recent').children.length) return;
  // Các số trước số hiện tại, mới nhất đứng đầu.
  const chips = view.history
    .slice(0, -1)
    .slice(-RECENT)
    .reverse()
    .map((n) => {
      const chip = document.createElement('span');
      chip.textContent = String(n);
      return chip;
    });
  $('recent').replaceChildren(...chips);

  if (view.latest !== null && view.latest !== previous?.latest) {
    popNumber($('current'));
    pulse(cells[view.latest - 1]);
  }
}

function renderPause(view: RoomView): void {
  const playing = view.status === 'playing';
  const paused = playing && view.paused;
  $('pause-row').hidden = !playing || (!view.canPause && !paused);
  $('pause-row').classList.toggle('active', paused);
  $('current').classList.toggle('paused', paused);

  const button = $('pause-btn');
  button.hidden = !view.canPause;
  button.textContent = paused ? t('Quay tiếp') : t('Tạm dừng');
  button.classList.toggle('btn-primary', paused);
  button.classList.toggle('btn-outline', !paused);

  let message = '';
  if (paused) {
    message = view.canPause ? t('Đang tạm dừng') : t('Đang tạm dừng, chờ chủ phòng quay tiếp');
  } else if (!view.isHost) message = t('Chủ phòng đang mất kết nối');
  $('pause-msg').textContent = message;
}

// Tờ dò không đổi trong suốt ván nên chỉ dựng một lần cho mỗi ván.
function renderSheets(view: RoomView, previous: RoomView | null): void {
  const container = $('sheets');
  if (!container.children.length) {
    container.append(...view.sheets.map(buildSheet));
  }
  const single = view.sheetCount === 1;
  container.classList.toggle('single', single);
  Array.from(container.children).forEach((sheet, index) => {
    sheet.classList.toggle('locked', single && index !== (view.chosen ?? 0));
  });
  const watching = Boolean(view.event?.out);
  container.hidden = watching;
  const marks = new Set(view.marks);
  const before = new Set(previous?.marks ?? []);
  container.querySelectorAll<HTMLElement>('td.num').forEach((td) => {
    const n = Number(td.dataset.number);
    td.classList.toggle('marked', marks.has(n));
    if (marks.has(n) && !before.has(n)) bounceMark(td.firstElementChild as HTMLElement);
  });
}

function renderResult(view: RoomView, previous: RoomView | null): void {
  $('winner').textContent = view.winner ? t('{a} đã KINH!', { a: view.winner }) : '';
  $<HTMLButtonElement>('kinh-btn').disabled = view.status !== 'playing';
  // Event tự tính Kinh, không có nút bấm.
  $('kinh-btn').hidden = Boolean(view.event);

  const finished = view.status === 'finished';
  $('again-box').hidden = !finished;
  $('again-btn').hidden = !view.isHost;
  const label = !view.event
    ? t('Chơi tiếp ván mới')
    : view.event.champion
      ? t('Chơi event mới')
      : t('Sang ván tiếp theo');
  $('again-btn').textContent = label;
  $('again-msg').textContent = view.isHost
    ? t('Giữ nguyên phòng và mã, mọi người được phát tờ mới.')
    : t('Chờ chủ phòng bấm {a}...', { a: label });

  if (finished && previous && previous.status !== 'finished') {
    if (view.winner) announce($('winner'));
    // Cuộn lên đầu trang; cuộn sát vào banner thì thanh số đang gọi sẽ che mất.
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
