// Ghi nhớ chỗ ngồi để vào lại đúng tờ dò sau khi rớt mạng hoặc đóng trang.
// sessionStorage: đúng tab này (tải lại trang thì tự vào lại).
// localStorage: cả máy này (mở tab mới thì hiện nút "Vào lại").

export interface SavedSeat {
  code: string;
  token: string;
}

const KEY = 'loto-seat';

function read(storage: Storage): SavedSeat | null {
  try {
    const seat = JSON.parse(storage.getItem(KEY) ?? 'null') as SavedSeat | null;
    return seat?.code && seat.token ? seat : null;
  } catch {
    return null;
  }
}

// Chỉ dùng chỗ đã lưu ở trang chủ hoặc đúng link mời của phòng đó.
function fitsThisPage(seat: SavedSeat | null): SavedSeat | null {
  if (!seat) return null;
  return ['/', `/join/${seat.code}`].includes(location.pathname) ? seat : null;
}

export const tabSeat = (): SavedSeat | null => fitsThisPage(read(sessionStorage));
export const deviceSeat = (): SavedSeat | null => fitsThisPage(read(localStorage));

export function saveSeat(seat: SavedSeat): void {
  const value = JSON.stringify({ code: seat.code, token: seat.token });
  sessionStorage.setItem(KEY, value);
  localStorage.setItem(KEY, value);
}

// Chỉ quên ở tab này, vẫn giữ nút "Vào lại" cho máy này.
export function forgetTab(): void {
  sessionStorage.removeItem(KEY);
}

export function forgetSeat(token: string): void {
  forgetTab();
  if (read(localStorage)?.token === token) localStorage.removeItem(KEY);
}
