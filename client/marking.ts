// Đánh dấu trên tờ dò: ô đổi ngay khi chạm, server trả lời sau. Mạng chậm thì
// người chơi vẫn thấy tay mình bấm tới đâu.
import type { Socket } from 'socket.io-client';
import { PendingMarks } from '../src/shared/pending-marks';
import type { MarkReply, RoomView } from '../src/shared/protocol';
import { bounceMark } from './animations';
import { $ } from './dom';

// Quá lâu không thấy trả lời thì bỏ dấu tạm, hiện lại đúng như server.
const REPLY_MS = 10_000;
const pending = new PendingMarks();

export function paintMarks(server: readonly number[]): void {
  const marks = pending.shown(server);
  $('sheets')
    .querySelectorAll<HTMLElement>('td.num')
    .forEach((td) => {
      const on = marks.has(Number(td.dataset.number));
      const added = on && !td.classList.contains('marked');
      td.classList.toggle('marked', on);
      if (added) bounceMark(td.firstElementChild as HTMLElement);
    });
}

// Ván mới: bỏ mọi lần chạm còn chờ của ván trước.
export function resetMarks(): void {
  pending.clear();
}

export function setupMarking(socket: Socket, currentView: () => RoomView | null): void {
  const repaint = (): void => {
    const view = currentView();
    if (view) paintMarks(view.marks);
  };

  $('sheets').addEventListener('click', (e) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>('td.num');
    // Đang mất mạng thì không nhận chạm, kẻo tưởng đã đánh mà server không biết.
    if (!cell || currentView()?.status !== 'playing' || !socket.connected) return;
    const number = Number(cell.dataset.number);
    // Tờ đã khóa: để server báo lỗi, không vẽ dấu tạm.
    if (cell.closest('.sheet')?.classList.contains('locked')) {
      socket.emit('game:mark', { number });
      return;
    }
    pending.tap(number);
    repaint();
    socket
      .timeout(REPLY_MS)
      .emit('game:mark', { number }, (error: Error | null, reply?: MarkReply) => {
        pending.settle(number);
        const view = currentView();
        if (view && !error && reply?.marks) view.marks = reply.marks;
        repaint();
      });
  });

  socket.on('disconnect', () => {
    pending.clear();
    repaint();
  });
}
