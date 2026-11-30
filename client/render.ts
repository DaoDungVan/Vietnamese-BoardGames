// Vẽ khung phòng và màn chờ. Màn chơi nằm trong render-game.ts.
import type { RoomView } from '../src/shared/protocol';
import { enterItems, enterScreen } from './animations';
import { $ } from './dom';
import { renderGame } from './render-game';

const AVATAR_COLORS = ['#b3392f', '#2f7d4f', '#2b6cb0', '#7b4ea3', '#b8660f', '#1d7a7c'];

export function renderRoom(view: RoomView, previous: RoomView | null): void {
  if (!previous) {
    $('lobby').hidden = true;
    $('room').hidden = false;
    $('link-hint').hidden = !['localhost', '127.0.0.1'].includes(location.hostname);
    renderPin(view.code);
    enterScreen($('room'));
  }

  $<HTMLInputElement>('invite-link').value = `${location.origin}/join/${view.code}`;
  // Chỉ hiện link mời lúc chờ, để khi chơi có chỗ cho 2 tờ dò. Vẫn vào được bằng mã.
  $('invite-box').hidden = view.status !== 'waiting';
  $('leave-btn').textContent = view.status === 'finished' ? 'Về trang chủ' : 'Rời phòng';

  const started = view.status !== 'waiting';
  $('waiting').hidden = started;
  $('playing').hidden = !started;

  if (!started) {
    renderWaiting(view, previous);
    return;
  }
  if (previous?.status === 'waiting') enterScreen($('playing'));
  renderGame(view, previous);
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

function element(className: string, text: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  return span;
}

function renderWaiting(view: RoomView, previous: RoomView | null): void {
  const items = view.players.map((player, index) => {
    const li = document.createElement('li');
    const avatar = element('avatar', (Array.from(player.name)[0] ?? '?').toUpperCase());
    avatar.style.background = AVATAR_COLORS[index % AVATAR_COLORS.length];
    li.append(avatar, element('player-name', player.name));
    li.classList.toggle('offline', !player.online);
    if (!player.online) li.append(element('offline-tag', 'Tạm rớt mạng'));
    if (player.isHost) li.append(element('host-tag', 'Chủ phòng'));
    return li;
  });
  $('player-list').replaceChildren(...items);
  $('player-count').textContent = String(items.length);
  // Chỉ animate người mới vào.
  enterItems(items.slice(previous?.players.length ?? 0));

  $('start-btn').hidden = !view.isHost;
  $('wait-msg').textContent = view.isHost
    ? 'Gửi mã hoặc link cho bạn bè, rồi bấm Bắt đầu.'
    : 'Chờ chủ phòng bắt đầu...';
}
