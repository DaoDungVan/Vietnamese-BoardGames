// Điện thoại tắt màn hình, chuyển app hay đổi sóng thì kết nối hay chết ngầm, màn
// hình đứng ở số cũ. Lúc quay lại, hoặc đang chơi mà lâu không thấy gì, hỏi
// server; không trả lời thì bỏ kết nối này để nối lại và lấy trạng thái mới.
import type { Socket } from 'socket.io-client';
import type { RoomView } from '../src/shared/protocol';

const REPLY_MS = 5_000;
// Dài hơn một nhịp quay số (10 giây).
const QUIET_MS = 15_000;
const CHECK_MS = 3_000;

export function setupFreshness(socket: Socket, currentView: () => RoomView | null): void {
  let heardAt = Date.now();
  let asking = false;

  const ask = (): void => {
    if (asking || !currentView() || !socket.connected) return;
    asking = true;
    heardAt = Date.now();
    socket.timeout(REPLY_MS).emit('room:sync', (error: Error | null) => {
      asking = false;
      // Đóng tầng kết nối bên dưới thì socket.io tự nối lại.
      if (error && socket.connected) socket.io.engine.close();
    });
  };

  socket.on('room:state', () => (heardAt = Date.now()));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') ask();
  });
  window.addEventListener('online', ask);
  window.setInterval(() => {
    const view = currentView();
    const drawing = view?.game === 'loto' && view.status === 'playing' && !view.paused;
    if (drawing && Date.now() - heardAt > QUIET_MS) ask();
  }, CHECK_MS);
}
