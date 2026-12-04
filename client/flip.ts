// Lật lá bài đang úp như lá bài cứng: nhấc từ góc dưới trái rồi lật ngửa.
// Nặn thì lật theo ngón tay, "Lật luôn" thì lật một phát.
import { tween } from './animations';

// Kéo quãng bằng chừng này lần bề ngang lá bài là lật trọn.
const DRAG_WIDTHS = 1.4;
// Buông tay khi đã quá nửa thì lật nốt, chưa tới thì úp lại.
const HALF = 0.5;

// Chặn trang web cuộn theo ngón tay. iPhone không nghe riêng CSS touch-action.
export function lockTouch(element: HTMLElement, active: () => boolean): void {
  const block = (e: TouchEvent): void => {
    if (active() && e.cancelable) e.preventDefault();
  };
  element.addEventListener('touchstart', block, { passive: false });
  element.addEventListener('touchmove', block, { passive: false });
}

// progress 0 là úp, 1 là ngửa. Qua nửa thì đổi sang mặt bài.
function pose(card: HTMLElement, progress: number): void {
  card.dataset.flip = String(progress);
  const angle = progress * 180;
  const cover = card.querySelector<HTMLElement>('.cover');
  if (cover) cover.hidden = angle >= 90;
  if (progress <= 0 || progress >= 1) {
    card.style.transform = '';
    return;
  }
  // Giữa chừng thì lá bài nhấc khỏi bàn, góc dưới trái đi trước.
  const lift = Math.sin(progress * Math.PI);
  card.style.transform = [
    'perspective(700px)',
    `translateY(${-18 * lift}px)`,
    `rotateX(${14 * lift}deg)`,
    `rotateZ(${-9 * lift}deg)`,
    `rotateY(${angle < 90 ? angle : angle - 180}deg)`,
    `scale(${1 + 0.08 * lift})`,
  ].join(' ');
}

const progressOf = (card: HTMLElement): number => Number(card.dataset.flip ?? 0);

// Lật nốt phần còn lại, dứt khoát.
export function flipOpen(card: HTMLElement, done: () => void, delay = 0): void {
  card.classList.add('lifting');
  tween(progressOf(card), 1, 0.34, (p) => pose(card, p), done, delay);
}

export function attachFlip(card: HTMLElement, onDone: () => void): void {
  const cover = document.createElement('div');
  cover.className = 'cover';
  card.append(cover);

  let start: [number, number] | null = null;
  const active = (): boolean => card.classList.contains('squeeze');
  lockTouch(card, active);
  card.addEventListener('pointerdown', (e) => {
    if (!active()) return;
    start = [e.clientX, e.clientY];
    card.setPointerCapture(e.pointerId);
    card.classList.add('lifting');
  });
  card.addEventListener('pointermove', (e) => {
    if (!start) return;
    const far = Math.hypot(e.clientX - start[0], e.clientY - start[1]);
    const progress = Math.min(1, far / ((card.offsetWidth || 1) * DRAG_WIDTHS));
    pose(card, progress);
    if (progress < 1) return;
    start = null;
    onDone();
  });
  const release = (): void => {
    if (!start) return;
    start = null;
    if (progressOf(card) >= HALF) return flipOpen(card, onDone);
    tween(progressOf(card), 0, 0.2, (p) => pose(card, p), () => card.classList.remove('lifting'));
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);
}
