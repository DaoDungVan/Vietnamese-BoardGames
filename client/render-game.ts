// Vẽ màn chơi. Chỉ cập nhật phần thay đổi để animation không bị cắt ngang.
import type { RoomView, Sheet } from '../src/shared/protocol';
import { announce, bounceMark, popNumber, pulse } from './animations';
import { $ } from './dom';

const RECENT = 8;
const BLOCK_ROWS = 3;
// Chữ trên dải ngăn giữa các khối, theo kiểu tờ dò giấy.
const BANDS = ['Lô Tô Mỹ Phong', 'Số lớn', 'Mã Đáo Thành Công'];

export function renderGame(view: RoomView, previous: RoomView | null): void {
  renderCaller(view, previous);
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
  $('notes').textContent = view.notes.join(' · ');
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

function band(text: string, className = ''): HTMLDivElement {
  const element = document.createElement('div');
  element.className = `band ${className}`.trim();
  element.textContent = text;
  return element;
}

function numberCell(n: number | null): HTMLTableCellElement {
  const td = document.createElement('td');
  if (n === null) {
    td.className = 'empty';
    return td;
  }
  td.className = 'num';
  td.dataset.number = String(n);
  const label = document.createElement('span');
  label.textContent = String(n);
  td.appendChild(label);
  return td;
}

// Một tờ dò: 3 khối × 3 hàng × 9 cột, giữa các khối là dải chữ.
function buildSheet(sheet: Sheet, index: number): HTMLElement {
  const paper = document.createElement('article');
  paper.className = `sheet sheet-${sheet.color}`;
  paper.setAttribute('aria-label', `Tờ dò số ${index + 1}`);
  for (let start = 0; start < sheet.rows.length; start += BLOCK_ROWS) {
    const block = start / BLOCK_ROWS;
    paper.append(band(BANDS[block], block === 2 ? 'band-script' : ''));
    const table = document.createElement('table');
    sheet.rows.slice(start, start + BLOCK_ROWS).forEach((row) => {
      const tr = document.createElement('tr');
      tr.append(...row.map(numberCell));
      table.appendChild(tr);
    });
    paper.append(table);
  }
  paper.append(band(`Tờ ${index + 1} · Đủ 5 số một hàng ngang là Kinh`, 'band-foot'));
  return paper;
}

// Tờ dò không đổi trong suốt ván nên chỉ dựng một lần.
function renderSheets(view: RoomView, previous: RoomView | null): void {
  const container = $('sheets');
  if (!container.children.length) {
    container.append(...view.sheets.map(buildSheet));
  }
  const marks = new Set(view.marks);
  const before = new Set(previous?.marks ?? []);
  container.querySelectorAll<HTMLElement>('td.num').forEach((td) => {
    const n = Number(td.dataset.number);
    td.classList.toggle('marked', marks.has(n));
    if (marks.has(n) && !before.has(n)) bounceMark(td.firstElementChild as HTMLElement);
  });
}

function renderResult(view: RoomView, previous: RoomView | null): void {
  $('winner').textContent = view.winner ? `${view.winner} đã KINH!` : '';
  $<HTMLButtonElement>('kinh-btn').disabled = view.status !== 'playing';
  if (view.winner && !previous?.winner) {
    announce($('winner'));
    // Cuộn lên đầu trang; cuộn sát vào banner thì thanh số đang gọi sẽ che mất.
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
