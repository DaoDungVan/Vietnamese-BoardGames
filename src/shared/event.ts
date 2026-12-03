// Hằng số của event đặc biệt, dùng chung cho server và trình duyệt.

// Mã phòng event là chữ, không phải 6 số. Mỗi lúc chỉ có một phòng event.
export const EVENT_CODE = 'CHAGEE';

// Mã hợp lệ: 6 chữ số của phòng thường, hoặc mã event.
export const ROOM_CODE = new RegExp(`^(\\d{6}|${EVENT_CODE})$`);

// Mã người dùng gõ. Bàn phím Telex biến "ee" thành "ê" nên phải đổi lại.
export function normalizeCode(raw: string): string {
  return raw
    .normalize('NFC')
    .toUpperCase()
    .replace(/Ê/g, 'EE')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}
