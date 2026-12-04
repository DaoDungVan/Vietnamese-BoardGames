// Thao tác nặn: kéo trên lá bài úp thì góc dưới trái gấp lên theo tay.
import { PEEL_DONE, peelPoint, peelProgress, peelShape, Point } from '../src/shared/peel';
import { glide } from './animations';

// Chặn trang web cuộn theo ngón tay. iPhone không nghe riêng CSS touch-action.
export function lockTouch(element: HTMLElement, active: () => boolean): void {
  const block = (e: TouchEvent): void => {
    if (active() && e.cancelable) e.preventDefault();
  };
  element.addEventListener('touchstart', block, { passive: false });
  element.addEventListener('touchmove', block, { passive: false });
}

export function attachPeel(card: HTMLElement, onDone: () => void): void {
  const cover = document.createElement('div');
  cover.className = 'cover';
  const shadow = document.createElement('div');
  shadow.className = 'flap-shadow';
  const flap = document.createElement('div');
  flap.className = 'flap';
  shadow.append(flap);
  card.append(cover, shadow);

  const size = (): [number, number] => [card.offsetWidth || 1, card.offsetHeight || 1];
  let point: Point = [0, 0];
  const polygon = (points: Point[], left: number, top: number): string =>
    points.length
      ? `polygon(${points.map(([x, y]) => `${x + left}px ${y + top}px`).join(',')})`
      : 'polygon(0 0, 0 0, 0 0)';
  const draw = (to: Point): void => {
    point = to;
    const [width, height] = size();
    const shape = peelShape(width, height, to);
    cover.style.clipPath = polygon(shape.cover, 0, 0);
    // Khung mép lật rộng gấp đôi lá bài để mép không bị cụt.
    flap.style.clipPath = polygon(shape.flap, width / 2, height / 2);
  };

  let start: Point | null = null;
  const active = (): boolean => card.classList.contains('squeeze');
  lockTouch(card, active);
  card.addEventListener('pointerdown', (e) => {
    if (!active()) return;
    start = [e.clientX, e.clientY];
    card.setPointerCapture(e.pointerId);
    card.classList.add('peeling');
  });
  card.addEventListener('pointermove', (e) => {
    if (!start) return;
    const [width, height] = size();
    const to = peelPoint(width, height, e.clientX - start[0], e.clientY - start[1]);
    draw(to);
    if (peelProgress(width, height, to) < PEEL_DONE) return;
    start = null;
    // Qua nửa lá rồi thì lật nốt cho trọn.
    glide(point, [width * 2.2, height - height * 2.2], draw, onDone);
  });
  const release = (): void => {
    if (!start) return;
    start = null;
    glide(point, [0, size()[1]], draw, () => card.classList.remove('peeling'));
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);
}
