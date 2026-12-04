// Vào lại phòng và rời phòng.
import type { Socket } from 'socket.io-client';
import type { RoomView } from '../src/shared/protocol';
import { $ } from './dom';
import { deviceSeat, forgetSeat, forgetTab, SavedSeat, tabSeat } from './seat';
import { t } from './i18n';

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
    button.textContent = t('Vào lại phòng {a}', { a: saved.code });
    button.hidden = false;
    button.addEventListener('click', () => resume(saved));
  }

  // Chạy cả lần kết nối đầu (tải lại trang) lẫn khi tự kết nối lại.
  socket.on('connect', () => {
    const view = currentView();
    if (replaced) return;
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
    showError(t('Bạn đã mở phòng này ở một tab khác. Tab này đã ngừng.'));
  });

  socket.on('disconnect', () => {
    const view = currentView();
    if (!view || replaced) return;
    showError(t('Mất kết nối, đang vào lại...'));
    // Thanh số đang gọi luôn bám trên đầu; trạng thái mới sẽ ghi đè dòng này.
    $('notes').textContent = t('Mất kết nối, đang vào lại...');
  });

  $('leave-btn').addEventListener('click', () => {
    const view = currentView();
    forgetTab();
    // Phòng đang khóa thì còn giữ chỗ để vào lại; không thì rời là mất chỗ.
    const locked =
      view?.status === 'playing' || view?.event?.started || view?.table?.held;
    if (view && !locked) forgetSeat(view.token);
    const goHome = (): void => location.assign('/');
    if (!view || !socket.connected) {
      goHome();
      return;
    }
    socket.emit('room:leave', {}, goHome);
    window.setTimeout(goHome, 1500);
  });
}
