// Phần chung của các trò bàn: làm cái, người chơi, bảng điểm.
import type { Socket } from 'socket.io-client';
import type { ScoreRow, TableView } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';
import { enterScreen } from './animations';
import { renderBauCua, setupBauCua } from './baucua';
import { $ } from './dom';
import { renderGhepMuoi, setupGhepMuoi } from './ghepmuoi';
import { renderPlayers } from './render-waiting';
import { formatDelta, onClick } from './table-ui';
import { unlockVoice } from './voice';
import { renderXiDach, setupXiDach } from './xidach';
import { st, t } from './i18n';

export function setupTable(socket: Socket, currentView: () => RoomView | null): void {
  onClick('cai-claim', () => {
    unlockVoice();
    socket.emit('cai:claim');
  });
  onClick('cai-release', () => socket.emit('cai:release'));
  // Bấm gì trên bàn cũng mở khóa tiếng, để iPhone đọc được ở lần sau.
  $('table').addEventListener('click', unlockVoice, { once: true });
  setupBauCua(socket, currentView);
  setupXiDach(socket, currentView);
  setupGhepMuoi(socket, currentView);
}

export function renderTable(view: RoomView, previous: RoomView | null): void {
  const table = view.table!;
  const area = $('table');
  if (area.hidden) {
    area.hidden = false;
    enterScreen(area);
  }
  renderCai(view, table);
  const { kind } = table.round;
  $('bc-area').hidden = kind !== 'baucua';
  $('xd-area').hidden = kind !== 'xidach';
  $('gm-area').hidden = kind !== 'ghepmuoi';
  // Hai trò bài dùng chung kiểu thu gọn (xidach-compact.css).
  area.classList.toggle('xd-table', kind !== 'baucua');
  if (table.round.kind === 'baucua') renderBauCua(view, table.round, previous);
  else if (table.round.kind === 'xidach') renderXiDach(view, table.round, previous);
  else renderGhepMuoi(view, table.round, previous);
  renderPlayers(view, previous, 'table-players', 'table-count');
  renderScore(table);
}

function renderCai(view: RoomView, table: TableView): void {
  const { cai, round } = table;
  const between =
    round.kind === 'baucua'
      ? round.phase !== 'shaken'
      : round.kind === 'xidach'
        ? round.phase === 'betting' || round.phase === 'done'
        : round.phase !== 'playing';
  $('cai-text').textContent = cai.you
    ? t('Bạn đang làm cái')
    : cai.name
      ? t('{a} làm cái{b}', { a: cai.name, b: cai.online ? '' : t(' (đang rớt mạng)') })
      : t('Chưa ai làm cái');
  $('cai-claim').hidden = Boolean(cai.name) || !between;
  $('cai-release').hidden = !cai.you || !between;
}

function cell(tag: 'td' | 'th', text: string, className = ''): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function scoreRow(row: ScoreRow): HTMLTableRowElement {
  const tr = document.createElement('tr');
  const tone = row.net > 0 ? 'plus' : row.net < 0 ? 'minus' : '';
  tr.append(
    cell('td', row.name),
    cell('td', formatDelta(row.net), tone),
    cell('td', String(row.rounds)),
    cell('td', row.drops ? String(row.drops) : ''),
  );
  return tr;
}

function renderScore(table: TableView): void {
  const head = document.createElement('tr');
  head.append(...[t('Tên'), t('Điểm'), t('Số ván'), t('Rớt mạng')].map((title) => cell('th', title)));
  $('score').replaceChildren(head, ...table.board.map(scoreRow));
  // Ghép Mười không tính điểm: chỉ còn lịch sử ai thắng.
  const scored = table.round.kind !== 'ghepmuoi';
  $('score-title').hidden = !scored;
  $('score').hidden = !table.board.length;
  $('score-empty').hidden = Boolean(scored ? table.board.length : table.history.length);
  $('history').replaceChildren(
    ...table.history.map((entry) => {
      const li = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = st(entry.title);
      const detail = document.createElement('span');
      // Mỗi người một đoạn; dịch từng đoạn, tên người giữ nguyên.
      detail.textContent = entry.detail.split(' · ').map(st).join(' · ');
      li.append(title, detail);
      return li;
    }),
  );
}
