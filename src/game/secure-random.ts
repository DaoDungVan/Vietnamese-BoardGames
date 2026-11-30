import { randomInt } from 'crypto';

// randomInt chỉ nhận khoảng nhỏ hơn 2^48.
const RANGE = 2 ** 47;

// Số ngẫu nhiên trong [0, 1) từ nguồn mật mã của hệ điều hành, không đoán trước được.
// Dùng cho thứ tự quay số, tờ dò và màu tờ.
export function secureRandom(): number {
  return randomInt(RANGE) / RANGE;
}
