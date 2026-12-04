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

// Bát úp rung khi cái lắc.
export function rattle(bowl: HTMLElement): void {
  if (reduced()) return;
  gsap.fromTo(
    bowl,
    { x: -14, rotation: -7 },
    {
      x: 14,
      rotation: 7,
      duration: 0.09,
      repeat: 11,
      yoyo: true,
      ease: 'sine.inOut',
      clearProps: 'transform',
    },
  );
}

// Mở bát: ba xúc xắc nảy ra lần lượt.
export function dropDice(dice: HTMLElement[]): void {
  if (reduced() || !dice.length) return;
  gsap.from(dice, {
    y: -40,
    opacity: 0,
    duration: 0.5,
    stagger: 0.18,
    ease: 'bounce.out',
    clearProps: 'all',
  });
}

// Xào bài: các lá trong xấp xòe ra hai bên rồi đan lại.
export function riffle(deck: HTMLElement): void {
  if (reduced()) return;
  gsap.fromTo(
    deck.children,
    { x: (i: number) => (i % 2 ? 46 : -46), rotation: (i: number) => (i % 2 ? 14 : -14) },
    { x: 0, rotation: 0, duration: 0.35, stagger: 0.05, ease: 'power2.inOut', overwrite: true, clearProps: 'transform' },
  );
}

// Lá mới kéo từ dưới xấp trượt về tay.
export function dealIn(card: HTMLElement): void {
  if (reduced()) return;
  gsap.from(card, { y: -70, opacity: 0, duration: 0.4, ease: 'power2.out', clearProps: 'all' });
}

// Buông tay giữa chừng khi nặn: lớp úp trở về chỗ cũ.
export function snapBack(cover: HTMLElement): void {
  if (reduced()) {
    cover.style.transform = '';
    return;
  }
  gsap.to(cover, { y: 0, duration: 0.2, ease: 'power2.out', clearProps: 'transform' });
}
