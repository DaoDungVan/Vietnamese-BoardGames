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

// Cuộn cho phần cần bấm lên đầu màn hình, chỉ khi phần cuối đang bị khuất.
export function bringIntoView(top: HTMLElement, bottom: HTMLElement): void {
  if (bottom.getBoundingClientRect().bottom <= window.innerHeight) return;
  top.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
}

// Ô người đang tới lượt sáng nhấp nháy. Danh sách được dựng lại mỗi lần nên phải
// hủy nhịp cũ, khỏi chạy tiếp trên phần tử đã bỏ.
let glowing: gsap.core.Tween | null = null;

export function glow(element: HTMLElement | null): void {
  glowing?.kill();
  glowing = null;
  if (!element || reduced()) return;
  glowing = gsap.fromTo(
    element,
    { boxShadow: '0 0 2px 1px rgba(179, 57, 47, 0.3)' },
    {
      boxShadow: '0 0 16px 6px rgba(179, 57, 47, 0.75)',
      duration: 0.7,
      ease: 'sine.inOut',
      repeat: -1,
      yoyo: true,
    },
  );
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

// Độ lệch từng nhịp xóc: ngang, dọc, nghiêng. Không đều nhau cho giống tay người.
const SWING = [
  [-22, -16, -12],
  [20, -28, 10],
  [-17, -8, -8],
  [24, -22, 13],
  [-24, -26, -11],
  [16, -6, 8],
  [-14, -20, -7],
  [18, -12, 9],
  [-9, -10, -4],
];

// Giữ cả chuỗi chuyển động để hủy hẳn: chỉ hủy tween thì onComplete vẫn chạy
// và giấu mất bát của ván sau.
let bowlMotion: gsap.core.Timeline | null = null;

// Dừng mọi chuyển động của bát và trả về chỗ cũ.
export function stillBowl(bowl: HTMLElement): void {
  bowlMotion?.kill();
  bowlMotion = null;
  gsap.killTweensOf(bowl);
  gsap.set(bowl, { clearProps: 'transform,opacity' });
}

// Nhấc bát xóc một hồi, dằn xuống, rồi thỉnh thoảng nhúc nhích trong lúc chờ mở.
export function rattle(bowl: HTMLElement): void {
  stillBowl(bowl);
  if (reduced()) return;
  const timeline = gsap.timeline();
  bowlMotion = timeline;
  timeline.to(bowl, { y: -22, duration: 0.18, ease: 'power2.out' });
  for (const [x, y, rotation] of SWING) {
    timeline.to(bowl, { x, y, rotation, duration: 0.11, ease: 'sine.inOut' });
  }
  timeline
    .to(bowl, { x: 0, y: 0, rotation: 0, duration: 0.18, ease: 'power3.in' })
    .to(bowl, { scaleX: 1.07, scaleY: 0.9, duration: 0.09, yoyo: true, repeat: 1 })
    .to(bowl, {
      keyframes: { rotation: [0, -4, 4, -2, 0] },
      duration: 0.55,
      repeat: -1,
      repeatDelay: 1.3,
    });
}

// Mở bát: bát nhấc lên, bay sang một bên rồi biến mất.
export function liftBowl(bowl: HTMLElement, done: () => void): void {
  stillBowl(bowl);
  if (reduced()) return done();
  bowlMotion = gsap
    .timeline({
      onComplete: () => {
        stillBowl(bowl);
        done();
      },
    })
    .to(bowl, { y: -26, rotation: -6, duration: 0.3, ease: 'power2.out' })
    .to(bowl, { x: 120, y: -80, rotation: 30, opacity: 0, duration: 0.45, ease: 'power2.in' });
}

// Xúc xắc hiện ra dưới bát, nảy lần lượt.
export function dropDice(dice: HTMLElement[]): void {
  if (reduced() || !dice.length) return;
  gsap.from(dice, {
    scale: 0.4,
    opacity: 0,
    duration: 0.4,
    delay: 0.25,
    stagger: 0.14,
    ease: 'back.out(2.4)',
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

// Chạy một con số từ from tới to để vẽ chuyển động theo ý.
export function tween(
  from: number,
  to: number,
  duration: number,
  draw: (value: number) => void,
  done: () => void,
  delay = 0,
): void {
  if (reduced()) {
    draw(to);
    return done();
  }
  const state = { value: from };
  gsap.to(state, {
    value: to,
    duration,
    delay,
    ease: 'power2.inOut',
    onUpdate: () => draw(state.value),
    onComplete: done,
  });
}
