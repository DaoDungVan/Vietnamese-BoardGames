// Vào lại phòng và rời phòng.
import type { Socket } from 'socket.io-client';
import type { RoomView } from '../src/shared/protocol';
import { $ } from './dom';
import { deviceSeat, forgetSeat, forgetTab, SavedSeat, tabSeat } from './seat';

export function setupConnection(
  socket: Socket,
  currentView: () => RoomView | null,
  showError: (message: string) => void,
): void {
  let trying: SavedSeat | null = null;
  let replaced = false;

  const resume = (seat: SavedSeat): void => {
    trying = seat;
    socket.emit('room:resume', { code: seat.code, token: seat.token });
  };

  const saved = deviceSeat();
  const button = $('resume-btn');
  if (saved) {
    button.textContent = `Vào lại phòng ${saved.code}`;
    button.hidden = false;
    button.addEventListener('click', () => resume(saved));
  }

  // Chạy cả lần kết nối đầu (tải lại trang) lẫn khi tự kết nối lại.
  socket.on('connect', () => {
    const view = currentView();
    if (view?.status === 'finished' || replaced) return;
    const seat = view ?? tabSeat();
    if (seat) resume(seat);
  });

  socket.on('room:resume-failed', ({ message }: { message: string }) => {
    if (trying) forgetSeat(trying.token);
    button.hidden = true;
    showError(message);
  });

  // Cùng một chỗ vừa được mở ở tab khác: tab này dừng lại.
  socket.on('room:replaced', () => {
    replaced = true;
    forgetTab();
    socket.disconnect();
    showError('Bạn đã mở phòng này ở một tab khác. Tab này đã ngừng.');
  });

  socket.on('disconnect', () => {
    const view = currentView();
    // Phòng đã kết thúc thì giữ nguyên kết quả trên màn hình.
    if (!view || view.status === 'finished' || replaced) return;
    showError('Mất kết nối, đang vào lại...');
  });

  $('leave-btn').addEventListener('click', () => {
    const view = currentView();
    forgetTab();
    // Đang chờ mà rời thì mất chỗ; đang chơi thì giữ để còn vào lại.
    if (view && view.status !== 'playing') forgetSeat(view.token);
    const goHome = (): void => location.assign('/');
    if (!view || view.status === 'finished' || !socket.connected) {
      goHome();
      return;
    }
    socket.emit('room:leave', {}, goHome);
    window.setTimeout(goHome, 1500);
  });
}
