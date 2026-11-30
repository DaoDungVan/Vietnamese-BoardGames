// Toàn bộ hiệu ứng GSAP, giữ nhẹ nhàng. Tắt khi người dùng chọn giảm chuyển động.
import { gsap } from 'gsap';

const reduced = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function enterScreen(element: HTMLElement): void {
  if (reduced()) return;
  gsap.from(element, {
    opacity: 0,
    y: 20,
    duration: 0.4,
    ease: 'power2.out',
    clearProps: 'all',
  });
}

export function enterItems(elements: HTMLElement[]): void {
  if (reduced() || !elements.length) return;
  gsap.from(elements, {
    opacity: 0,
    y: 10,
    duration: 0.3,
    // Phòng đông người thì tổng thời gian vẫn ngắn.
    stagger: { amount: 0.4 },
    ease: 'power2.out',
    clearProps: 'all',
  });
}

// Con cờ số vừa bốc rơi xuống.
export function popNumber(token: HTMLElement): void {
  if (reduced()) return;
  gsap.fromTo(
    token,
    { y: -26, scale: 0.85 },
    {
      y: 0,
      scale: 1,
      duration: 0.55,
      ease: 'bounce.out',
      overwrite: true,
      clearProps: 'transform',
    },
  );
}

// Logo 美風 đóng xuống như đóng dấu.
export function brandIntro(): void {
  if (reduced()) return;
  gsap.from('.brand .seal', {
    scale: 1.5,
    rotation: -14,
    duration: 0.45,
    ease: 'power3.in',
    clearProps: 'all',
  });
}

export function pulse(element: HTMLElement): void {
  if (reduced()) return;
  gsap.fromTo(
    element,
    { scale: 1.4 },
    { scale: 1, duration: 0.4, ease: 'back.out(2)', overwrite: true, clearProps: 'transform' },
  );
}

export function bounceMark(label: HTMLElement): void {
  if (reduced()) return;
  gsap.fromTo(
    label,
    { scale: 1.45 },
    { scale: 1, duration: 0.35, ease: 'back.out(2.5)', overwrite: true, clearProps: 'transform' },
  );
}

export function shake(element: HTMLElement): void {
  if (reduced()) return;
  gsap.fromTo(
    element,
    { x: -8 },
    { x: 0, duration: 0.45, ease: 'elastic.out(1, 0.3)', overwrite: true },
  );
}

export function announce(banner: HTMLElement): void {
  if (reduced()) return;
  gsap.fromTo(
    banner,
    { scale: 0.7 },
    { scale: 1, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform' },
  );
}
