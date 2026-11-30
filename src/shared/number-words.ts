const DIGITS = [
  'không',
  'một',
  'hai',
  'ba',
  'bốn',
  'năm',
  'sáu',
  'bảy',
  'tám',
  'chín',
];

// Đọc số 0–99 bằng chữ tiếng Việt, ví dụ 21 → "hai mươi mốt", 15 → "mười lăm".
export function numberWords(n: number): string {
  if (n < 10) return DIGITS[n];
  const tens = Math.floor(n / 10);
  const unit = n % 10;
  const head = tens === 1 ? 'mười' : `${DIGITS[tens]} mươi`;
  if (unit === 0) return head;
  let tail = DIGITS[unit];
  if (unit === 5) tail = 'lăm';
  else if (unit === 1 && tens > 1) tail = 'mốt';
  else if (unit === 4 && tens > 1) tail = 'tư';
  return `${head} ${tail}`;
}
