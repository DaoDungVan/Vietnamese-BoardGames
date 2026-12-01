// Ảnh đại diện do trình duyệt gửi lên, người khác trong phòng sẽ tải ảnh đó,
// nên chỉ nhận ảnh nằm trên máy chủ ảnh của Google.
const GOOGLE_PHOTO = /^https:\/\/lh\d\.googleusercontent\.com\/[\w\-./=]{1,400}$/;

export function isAvatarUrl(value: unknown): value is string {
  return typeof value === 'string' && GOOGLE_PHOTO.test(value);
}
