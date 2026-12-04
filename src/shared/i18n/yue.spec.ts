import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { spokenNote, spokenText, YUE } from './yue';

const client = join(__dirname, '..', '..', '..', 'client');

describe('câu đọc tiếng Quảng Đông', () => {
  it('mọi câu say(...) của trình duyệt đều có câu tiếng Quảng', () => {
    const keys = readdirSync(client)
      .filter((name) => name.endsWith('.ts'))
      .flatMap((name) =>
        Array.from(
          readFileSync(join(client, name), 'utf8').matchAll(/\bsay\(\s*'((?:[^'\\]|\\.)*)'/g),
          (m) => m[1],
        ),
      );
    expect(keys.length).toBeGreaterThan(8);
    expect(keys.filter((key) => YUE[key] === undefined)).toEqual([]);
  });

  it('điền chỗ trống; tiếng Việt giữ nguyên câu gốc', () => {
    expect(spokenText('zh', 'Số {a}', { a: 54 })).toBe('54號');
    expect(spokenText('vi', 'Số {a}', { a: 'năm mươi' })).toBe('Số năm mươi');
  });

  it('đọc được thông báo của event, giữ nguyên tên người', () => {
    expect(spokenNote('zh', 'Văn được uống free!')).toBe('Văn有得免費飲！');
    expect(spokenNote('zh', 'An, Chi đã Kinh. Còn 3 người.')).toBe('An, Chi中咗喇。仲有3個人。');
    expect(spokenNote('vi', 'Văn được uống free!')).toBe('Văn được uống free!');
  });
});
