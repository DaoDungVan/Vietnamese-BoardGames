// Điểm vào của trình duyệt: kết nối socket và gắn sự kiện.
import { io } from 'socket.io-client';
import type { RoomView } from '../src/shared/protocol';
import { brandIntro, shake } from './animations';
import { $ } from './dom';
import './fonts';
import { renderRoom } from './render';
import { announceChange, setupVoice, unlockVoice } from './voice';

const socket = io();
let view: RoomView | null = null;

function setStatus(message: string): void {
  $('status').textContent = message;
}

function showError(message: string | string[]): void {
  const text = Array.isArray(message) ? message.join(', ') : message;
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
  socket.emit('room:create', { name: inputValue('name') });
}

function joinRoom(): void {
  unlockVoice();
  $('lobby-error').textContent = '';
  socket.emit('room:join', { code: inputValue('pin'), name: inputValue('name') });
}

async function copyLink(): Promise<void> {
  const input = $<HTMLInputElement>('invite-link');
  try {
    await navigator.clipboard.writeText(input.value);
    setStatus('Đã sao chép link mời.');
  } catch {
    // Trang http qua địa chỉ IP không dùng được clipboard API.
    input.select();
    setStatus('Hãy sao chép link đang được chọn.');
  }
}

brandIntro();
setupVoice();

$('create-btn').addEventListener('click', createRoom);
$('join-btn').addEventListener('click', joinRoom);
$('copy-btn').addEventListener('click', () => void copyLink());
$('start-btn').addEventListener('click', () => socket.emit('room:start'));
$('kinh-btn').addEventListener('click', () => socket.emit('game:kinh'));
$('leave-btn').addEventListener('click', () => location.assign('/'));

$<HTMLInputElement>('pin').addEventListener('input', (e) => {
  const input = e.target as HTMLInputElement;
  input.value = input.value.replace(/\D/g, '').slice(0, 6);
});

$('sheets').addEventListener('click', (e) => {
  const cell = (e.target as HTMLElement).closest<HTMLElement>('td.num');
  if (!cell || view?.status !== 'playing') return;
  socket.emit('game:mark', { number: Number(cell.dataset.number) });
});

socket.on('room:state', (next: RoomView) => {
  const previous = view;
  view = next;
  renderRoom(next, previous);
  announceChange(next, previous);
});
socket.on('room:error', ({ message }: { message: string }) => showError(message));
socket.on('exception', ({ message }: { message: string | string[] }) =>
  showError(message),
);
socket.on('room:message', ({ message }: { message: string }) => setStatus(message));
socket.on('disconnect', () => {
  // Phòng đã kết thúc thì giữ nguyên kết quả trên màn hình.
  if (!view || view.status === 'finished') return;
  setStatus('Mất kết nối, bạn đã rời phòng. Hãy vào lại bằng mã hoặc link.');
});
