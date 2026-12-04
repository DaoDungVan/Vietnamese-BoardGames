// Phần chung của Bầu Cua và Xì Dách: đổi trò, làm cái, người chơi, bảng điểm.
import type { Socket } from 'socket.io-client';
import type { ScoreRow, TableView } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';
import { enterScreen } from './animations';
import { renderBauCua, setupBauCua } from './baucua';
import { $ } from './dom';
import { renderPlayers } from './render-waiting';
import { formatDelta, onClick } from './table-ui';
import { unlockVoice } from './voice';
import { renderXiDach, setupXiDach } from './xidach';

export function setupTable(socket: Socket, currentView: () => RoomView | null): void {
  $('game-switch').addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('button[data-game]');
    if (button) socket.emit('room:game', { game: button.dataset.game });
  });
  onClick('cai-claim', () => {
    unlockVoice();
    socket.emit('cai:claim');
  });
  onClick('cai-release', () => socket.emit('cai:release'));
  // Bấm gì trên bàn cũng mở khóa tiếng, để iPhone đọc được ở lần sau.
  $('table').addEventListener('click', unlockVoice, { once: true });
  setupBauCua(socket, currentView);
  setupXiDach(socket, currentView);
}

export function renderTable(view: RoomView, previous: RoomView | null): void {
  const table = view.table!;
  const area = $('table');
  if (area.hidden) {
    area.hidden = false;
    enterScreen(area);
  }
  renderCai(view, table);
  const bauCua = table.round.kind === 'baucua';
  $('bc-area').hidden = !bauCua;
  $('xd-area').hidden = bauCua;
  // Đổi trò thì vẽ lại từ đầu, không so với trạng thái của trò cũ.
  const same = previous?.game === view.game ? previous : null;
  if (table.round.kind === 'baucua') renderBauCua(view, table.round, same);
  else renderXiDach(view, table.round, same);
  renderPlayers(view, previous, 'table-players', 'table-count');
  renderScore(table);
}

function renderCai(view: RoomView, table: TableView): void {
  const { cai, round } = table;
  const between =
    round.kind === 'baucua'
      ? round.phase !== 'shaken'
      : round.phase === 'betting' || round.phase === 'done';
  $('cai-text').textContent = cai.you
    ? 'Bạn đang làm cái'
    : cai.name
      ? `${cai.name} làm cái${cai.online ? '' : ' (đang rớt mạng)'}`
      : 'Chưa ai làm cái';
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
  head.append(...['Tên', 'Điểm', 'Số ván', 'Rớt mạng'].map((t) => cell('th', t)));
  $('score').replaceChildren(head, ...table.board.map(scoreRow));
  $('score').hidden = !table.board.length;
  $('score-empty').hidden = Boolean(table.board.length);
  $('history').replaceChildren(
    ...table.history.map((entry) => {
      const li = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = entry.title;
      const detail = document.createElement('span');
      detail.textContent = entry.detail;
      li.append(title, detail);
      return li;
    }),
  );
}
