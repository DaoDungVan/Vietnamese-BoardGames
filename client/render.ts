// Vẽ khung phòng, rồi chuyển cho màn chờ hoặc màn chơi.
import { GAME_NAMES } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';
import { enterItems, enterScreen } from './animations';
import { $ } from './dom';
import { t } from './i18n';
import { renderEvent } from './event';
import { resetMarks } from './marking';
import { renderGame } from './render-game';
import { renderWaiting } from './render-waiting';
import { renderTable } from './table';

export function renderRoom(view: RoomView, previous: RoomView | null): void {
  if (!previous) {
    $('lobby').hidden = true;
    $('room').hidden = false;
    $('link-hint').hidden = !['localhost', '127.0.0.1'].includes(location.hostname);
    renderPin(view.code);
    enterScreen($('room'));
  } else if (previous.round !== view.round) {
    clearRound();
  }

  $<HTMLInputElement>('invite-link').value = `${location.origin}/join/${view.code}`;
  // Ẩn link mời khi phòng khóa: người mới không vào được và để chỗ cho tờ dò.
  const dealing = view.table?.round.kind === 'ghepmuoi' && view.table.round.phase === 'playing';
  $('invite-box').hidden = view.status === 'playing' || Boolean(view.event?.started) || dealing;
  renderEvent(view, previous);
  $('game-name').textContent = t(GAME_NAMES[view.game]);
  // Hai trò bài nhiều thứ trên màn hình nên đầu trang thu nhỏ lại.
  const cards = view.game === 'xidach' || view.game === 'ghepmuoi';
  $('room').classList.toggle('room-xidach', cards);

  if (view.table) {
    $('waiting').hidden = true;
    $('playing').hidden = true;
    renderTable(view, previous);
    return;
  }
  $('table').hidden = true;

  const waiting = view.status === 'waiting';
  $('waiting').hidden = !waiting;
  $('playing').hidden = waiting;

  if (waiting) {
    if (previous && previous.status !== 'waiting') {
      enterScreen($('waiting'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    renderWaiting(view, previous);
    return;
  }
  if (previous?.status === 'waiting') enterScreen($('playing'));
  renderGame(view, previous);
}

// Ván mới: bỏ tờ dò, số vừa gọi và thông báo của ván trước.
function clearRound(): void {
  resetMarks();
  for (const id of ['sheets', 'choose-sheets', 'recent', 'winner', 'status']) {
    $(id).replaceChildren();
  }
}

// Mỗi chữ số của mã phòng nằm trong một ô riêng.
function renderPin(code: string): void {
  const digits = Array.from(code, (digit) => {
    const tile = document.createElement('span');
    tile.textContent = digit;
    return tile;
  });
  $('pin-display').replaceChildren(...digits);
  enterItems(digits);
}
