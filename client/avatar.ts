// Vẽ ảnh đại diện: chữ cái đầu của tên, ảnh Google (nếu có) đè lên trên.
import { isAvatarUrl } from '../src/shared/avatar';

export function fillAvatar(element: HTMLElement, name: string, picture?: string): void {
  element.textContent = (Array.from(name)[0] ?? '?').toUpperCase();
  if (!isAvatarUrl(picture)) return;
  const image = document.createElement('img');
  image.alt = '';
  image.referrerPolicy = 'no-referrer';
  // Ảnh lỗi thì bỏ đi, còn lại chữ cái đầu.
  image.onerror = () => image.remove();
  image.src = picture;
  element.appendChild(image);
}
