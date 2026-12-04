// Điểm vào của trình duyệt: kết nối socket và gắn sự kiện.
import { io } from 'socket.io-client';
import { normalizeCode } from '../src/shared/event';
import type { RoomView } from '../src/shared/protocol';
import { accountAvatar, setupAccount } from './account';
import { brandIntro, shake } from './animations';
import { setupConnection } from './connection';
import { $ } from './dom';
import { setupEvent } from './event';
import './fonts';
import { renderRoom } from './render';
import { saveSeat } from './seat';
import { setupTable } from './table';
import { announceTable } from './table-voice';
import { announceChange, setupVoice, unlockVoice } from './voice';
import { setupLanguage, st, t } from './i18n';

// Nối thẳng websocket cho nhanh vào phòng; mạng chặn websocket thì lùi về polling.
const socket = io({ transports: ['websocket', 'polling'], tryAllTransports: true });
let view: RoomView | null = null;

function setStatus(message: string): void {
  $('status').textContent = message;
}

function showError(message: string | string[]): void {
  const text = Array.isArray(message) ? message.map(st).join(', ') : st(message);
  const target = view ? $('status') : $('lobby-error');
  target.textContent = text;
  shake(target);
}

function inputValue(id: string): string {
  return $<HTMLInputElement>(id).value;
}

function createRoom(): void {
  unlockVoice();
  $('lobby-error').textContent = '';
  socket.emit('room:create', {
    name: inputValue('name'),
    avatar: accountAvatar(),
    game: document.querySelector<HTMLInputElement>('input[name="game"]:checked')?.value,
  });
}

function joinRoom(): void {
  unlockVoice();
  $('lobby-error').textContent = '';
  socket.emit('room:join', {
    code: normalizeCode(inputValue('pin')),
    name: inputValue('name'),
    avatar: accountAvatar(),
  });
}

async function copyLink(): Promise<void> {
  const input = $<HTMLInputElement>('invite-link');
  try {
    await navigator.clipboard.writeText(input.value);
    setStatus(t('Đã sao chép link mời.'));
  } catch {
    // Trang http qua địa chỉ IP không dùng được clipboard API.
    input.select();
    setStatus(t('Hãy sao chép link đang được chọn.'));
  }
}

// Dịch trang trước khi gắn sự kiện và nhận dữ liệu.
setupLanguage();
brandIntro();
setupVoice();
setupAccount();

$('create-btn').addEventListener('click', createRoom);
$('join-btn').addEventListener('click', joinRoom);
$('copy-btn').addEventListener('click', () => void copyLink());
$('start-btn').addEventListener('click', () => socket.emit('room:start'));
$('kinh-btn').addEventListener('click', () => socket.emit('game:kinh'));
$('pause-btn').addEventListener('click', () => {
  if (view) socket.emit('room:pause', { paused: !view.paused });
});
$('again-btn').addEventListener('click', () => {
  unlockVoice();
  socket.emit('room:again');
});

$('count-buttons').addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest<HTMLElement>('button[data-count]');
  if (button) socket.emit('room:sheet-count', { count: Number(button.dataset.count) });
});

$('choose-sheets').addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest<HTMLElement>('button[data-sheet]');
  if (!button) return;
  unlockVoice();
  socket.emit('room:choose-sheet', { sheet: Number(button.dataset.sheet) });
});

$<HTMLInputElement>('pin').addEventListener('input', (e) => {
  const input = e.target as HTMLInputElement;
  // Chữ thì để nguyên cho bộ gõ làm việc, chuẩn hóa lúc bấm vào phòng.
  if (/^\d/.test(input.value)) input.value = input.value.replace(/\D/g, '').slice(0, 6);
});

$('sheets').addEventListener('click', (e) => {
  const cell = (e.target as HTMLElement).closest<HTMLElement>('td.num');
  if (!cell || view?.status !== 'playing') return;
  socket.emit('game:mark', { number: Number(cell.dataset.number) });
});

socket.on('room:state', (next: RoomView) => {
  const previous = view;
  view = next;
  saveSeat(next);
  // Vừa vào lại sau khi rớt mạng: xóa thông báo mất kết nối.
  if ($('status').textContent?.startsWith(t('Mất kết nối'))) setStatus('');
  renderRoom(next, previous);
  if (next.table) announceTable(next, previous);
  else announceChange(next, previous);
});
socket.on('room:error', ({ message }: { message: string }) => showError(message));
socket.on('exception', ({ message }: { message: string | string[] }) =>
  showError(message),
);
socket.on('room:message', ({ message }: { message: string }) => setStatus(st(message)));
setupConnection(socket, () => view, showError);
setupEvent(socket, () => view, setStatus);
setupTable(socket, () => view);
