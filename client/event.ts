// Event đặc biệt: nút mở/đóng, chọn kiểu chơi và phần hiển thị riêng của event.
import type { Socket } from 'socket.io-client';
import type { RoomView } from '../src/shared/protocol';
import { accountAvatar, accountSession } from './account';
import { announce } from './animations';
import { $ } from './dom';
import { forgetSeat } from './seat';
import { unlockVoice } from './voice';
import { t } from './i18n';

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

  // Đóng event không hoàn tác được nên phải xác nhận ở một nút khác.
  $('close-event-btn').addEventListener('click', () => {
    askClose(true);
    $('close-confirm').scrollIntoView({ block: 'nearest' });
  });
  $('close-keep-btn').addEventListener('click', () => askClose(false));
  $('close-yes-btn').addEventListener('click', () => {
    askClose(false);
    socket.emit('event:close');
  });

  socket.on('room:closed', () => {
    const view = currentView();
    if (view) forgetSeat(view.token);
    setStatus(t('Event đã đóng. Đang về trang chủ...'));
    window.setTimeout(() => location.assign('/'), 2000);
  });
}

function askClose(asking: boolean): void {
  $('close-event-btn').hidden = asking;
  $('close-confirm').hidden = !asking;
}

export function renderEvent(view: RoomView, previous: RoomView | null): void {
  const event = view.event;
  document.body.classList.toggle('event-theme', Boolean(event));
  const canClose = Boolean(event && view.isHost);
  $('close-event-box').hidden = !canClose;
  if (!canClose) askClose(false);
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
    ? t('Còn {a} người chưa Kinh', { a: event.alive })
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
    ? t('{a} được uống free!', { a: event.champion })
    : t('{a} phải mời trà sữa đó nha!', { a: event.lastOut.join(', ') });
  const list = document.createElement('span');
  list.textContent = `${event.champion ? t('Người mời') : t('Đã Kinh')} (${paid.length}): ${paid.join(', ')}`;
  banner.replaceChildren(title, list);

  if (previous?.event && event.outWave > previous.event.outWave) announce(banner);
}
