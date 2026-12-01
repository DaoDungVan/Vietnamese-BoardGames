// Đọc tên từ ID token mà nút "Đăng nhập với Google" trả về trong trình duyệt.
// Chỉ dùng để điền sẵn tên. Chữ ký token KHÔNG được kiểm tra, nên không được dùng
// kết quả này để cấp quyền hay tin danh tính của ai ở phía server.

export interface GoogleProfile {
  id: string;
  name: string;
  // Ảnh đại diện (https), nếu tài khoản có.
  picture?: string;
}

interface TokenPayload {
  aud?: string;
  exp?: number;
  sub?: string;
  name?: string;
  given_name?: string;
  picture?: string;
}

function decodePayload(credential: string): TokenPayload {
  const part = credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const padded = part + '='.repeat((4 - (part.length % 4)) % 4);
  // Giải mã theo byte để giữ đúng dấu tiếng Việt.
  const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as TokenPayload;
}

export function readGoogleProfile(
  credential: string,
  clientId: string,
  now: number,
): GoogleProfile | null {
  try {
    const data = decodePayload(credential);
    if (data.aud !== clientId || !data.sub) return null;
    if (!data.exp || data.exp * 1000 < now) return null;
    const name = String(data.name ?? data.given_name ?? '').trim();
    if (!name) return null;
    const picture = String(data.picture ?? '');
    return picture.startsWith('https://')
      ? { id: data.sub, name, picture }
      : { id: data.sub, name };
  } catch {
    return null;
  }
}
