// Event đặc biệt: nút mở/đóng, chọn kiểu chơi và phần hiển thị riêng của event.
import type { Socket } from 'socket.io-client';
import type { RoomView } from '../src/shared/protocol';
import { accountAvatar, accountSession } from './account';
import { announce } from './animations';
import { $ } from './dom';
import { forgetSeat } from './seat';
import { unlockVoice } from './voice';

const CLOSE_LABEL = 'Đóng event';

export function setupEvent(
  socket: Socket,
  currentView: () => RoomView | null,
  setStatus: (message: string) => void,
): void {
  document.getElementById('event-btn')?.addEventListener('click', () => {
    unlockVoice();
    $('lobby-error').textContent = '';
    socket.emit('event:open', {
      name: $<HTMLInputElement>('name').value,
      avatar: accountAvatar(),
      session: accountSession(),
    });
  });

  $('event-modes').addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('button[data-mode]');
    if (button) socket.emit('event:mode', { mode: button.dataset.mode });
  });

  // Đóng event không hoàn tác được nên phải bấm hai lần.
  let armed = 0;
  const close = $('close-event-btn');
  close.addEventListener('click', () => {
    if (!armed) {
      close.textContent = 'Bấm lần nữa để đóng';
      armed = window.setTimeout(() => {
        close.textContent = CLOSE_LABEL;
        armed = 0;
      }, 4000);
      return;
    }
    window.clearTimeout(armed);
    armed = 0;
    close.textContent = CLOSE_LABEL;
    socket.emit('event:close');
  });

  socket.on('room:closed', () => {
    const view = currentView();
    if (view) forgetSeat(view.token);
    setStatus('Event đã đóng. Đang về trang chủ...');
    window.setTimeout(() => location.assign('/'), 2000);
  });
}

export function renderEvent(view: RoomView, previous: RoomView | null): void {
  const event = view.event;
  $('close-event-btn').hidden = !(event && view.isHost);
  $('event-setup').hidden = !event;
  $('event-banner').hidden = true;
  $('event-watch').hidden = true;
  if (!event) return;

  const locked = !view.isHost || event.started;
  $('event-modes')
    .querySelectorAll<HTMLButtonElement>('button')
    .forEach((button) => {
      const selected = button.dataset.mode === event.mode;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
      button.disabled = locked;
    });
  $('event-count').textContent = event.started
    ? `Còn ${event.alive} người chưa Kinh`
    : '';

  $('event-watch').hidden = !event.out || Boolean(event.champion);
  renderBanner(view, previous);
}

function renderBanner(view: RoomView, previous: RoomView | null): void {
  const event = view.event!;
  const paid = view.players.filter((p) => p.out).map((p) => p.name);
  if (!paid.length) return;

  const banner = $('event-banner');
  banner.hidden = false;
  banner.classList.toggle('champion', Boolean(event.champion));
  const title = document.createElement('strong');
  title.textContent = event.champion
    ? `${event.champion} được uống free!`
    : `${event.lastOut.join(', ')} phải mời trà sữa đó nha!`;
  const list = document.createElement('span');
  list.textContent = `${event.champion ? 'Người mời' : 'Đã Kinh'} (${paid.length}): ${paid.join(', ')}`;
  banner.replaceChildren(title, list);

  if (previous?.event && event.outWave > previous.event.outWave) announce(banner);
}
