// Hình 6 cửa bầu cua, vẽ tay bằng SVG (không có emoji quả bầu).
import type { Face } from '../src/shared/games';

const ART: Record<Face, string> = {
  bau: '<path fill="#4f8a3a" d="M30 14c-6 0-9 5-8 10 1 4-1 6-5 9-5 4-8 9-8 14 0 10 10 15 23 15s23-5 23-15c0-5-3-10-8-14-4-3-6-5-5-9 1-5-3-10-9-10z"/><path fill="none" stroke="#6b4a1f" stroke-width="4" stroke-linecap="round" d="M32 15c0-5 2-9 7-11"/><path fill="none" stroke="#a9cf7a" stroke-width="3" stroke-linecap="round" d="M18 42c-2 3-3 8 0 12"/>',
  cua: '<g fill="none" stroke="#b3321f" stroke-width="4" stroke-linecap="round"><path d="M18 36 6 32M18 42 7 45M21 48l-9 9M46 36l12-4M46 42l11 3M43 48l9 9M20 30l-6-10M44 30l6-10"/></g><ellipse fill="#d4472c" cx="32" cy="40" rx="18" ry="13"/><path fill="#d4472c" d="M14 22c-8-2-9-12-2-16l2 8 6-5c4 7 0 14-6 13zM50 22c8-2 9-12 2-16l-2 8-6-5c-4 7 0 14 6 13z"/><circle fill="#fff" cx="26" cy="32" r="3.5"/><circle fill="#fff" cx="38" cy="32" r="3.5"/><circle cx="26" cy="32" r="1.8"/><circle cx="38" cy="32" r="1.8"/>',
  tom: '<path fill="#e8734a" d="M50 16C28 6 8 20 10 38c1 10 9 17 19 18l-2-9c-5-1-9-5-9-10 0-9 12-16 26-10 6 3 12-7 6-11z"/><g stroke="#fff3e6" stroke-width="2"><path d="m22 17 7 12M13 29l13 6M12 43l12-3"/></g><path fill="#c4502c" d="m28 47 14 3-8 5 7 7-14-4z"/><circle cx="47" cy="19" r="2.8"/><path fill="none" stroke="#c4502c" stroke-width="2" stroke-linecap="round" d="M53 18c8 4 9 16 3 24M51 22c3 8 1 15-5 20"/>',
  ca: '<path fill="#2f78b7" d="M6 32c8-14 22-18 34-12 4 2 7 5 9 8l11-11v30L49 36c-2 3-5 6-9 8-12 6-26 2-34-12z"/><path fill="#1f5a8c" d="M22 19c5-8 12-9 18-5l-4 7zM24 45c4 7 10 8 15 5l-3-6z"/><circle fill="#fff" cx="17" cy="28" r="4"/><circle cx="17" cy="28" r="2"/><path fill="none" stroke="#bfe0f5" stroke-width="2" d="M27 24c4 5 4 11 0 16M35 25c3 4 3 10 0 14"/>',
  ga: '<path fill="#e39a2d" d="M20 14c8 0 11 8 11 16 5 4 12 3 16-4 2-4 6-8 11-8-3 5-1 8-1 14 0 13-10 21-22 21-14 0-21-9-21-20 0-5 1-8 1-11-1-5 1-8 5-8z"/><path fill="#c62f21" d="M15 15c-2-5 0-9 4-7 1-5 7-5 7-1 4-2 7 2 4 7zM15 28c-3 4-1 9 3 7z"/><path fill="#f2c230" d="M15 19 4 24l11 3z"/><circle cx="20" cy="22" r="2.5"/><path fill="none" stroke="#9a5a12" stroke-width="3" stroke-linecap="round" d="M30 53v8h-6M40 51v10h-6"/><path fill="none" stroke="#9a5a12" stroke-width="2.5" d="M28 37c5 6 13 6 18 0"/>',
  nai: '<g fill="none" stroke="#6b3f1c" stroke-width="4" stroke-linecap="round"><path d="M23 22C18 16 17 10 18 3M18 12 9 7M22 20 11 18M41 22c5-6 6-12 5-19M46 12l9-5M42 20l11-2"/></g><path fill="#b9763a" d="M32 19c11 0 15 8 14 17l-6 19c-2 7-14 7-16 0l-6-19c-1-9 3-17 14-17z"/><path fill="#b9763a" d="M20 30 5 28c2 8 9 11 17 8zM44 30l15-2c-2 8-9 11-17 8z"/><path fill="#f1dcc0" d="M32 41c6 0 8 5 7 10l-3 7c-2 3-6 3-8 0l-3-7c-1-5 1-10 7-10z"/><circle cx="25" cy="33" r="2.8"/><circle cx="39" cy="33" r="2.8"/><ellipse cx="32" cy="48" rx="4" ry="3"/>',
};

export function faceIcon(face: Face): SVGSVGElement {
  const holder = document.createElement('div');
  holder.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true" class="face-icon">${ART[face]}</svg>`;
  return holder.firstElementChild as SVGSVGElement;
}
