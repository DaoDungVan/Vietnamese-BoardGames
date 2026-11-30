import { numberWords } from './number-words';

describe('đọc số tiếng Việt', () => {
  it.each([
    [1, 'một'],
    [5, 'năm'],
    [10, 'mười'],
    [11, 'mười một'],
    [14, 'mười bốn'],
    [15, 'mười lăm'],
    [20, 'hai mươi'],
    [21, 'hai mươi mốt'],
    [24, 'hai mươi tư'],
    [55, 'năm mươi lăm'],
    [90, 'chín mươi'],
  ])('%i → %s', (n, words) => {
    expect(numberWords(n)).toBe(words);
  });

  it('mỗi số từ 1 đến 90 đọc một kiểu riêng', () => {
    const all = Array.from({ length: 90 }, (_, i) => numberWords(i + 1));
    expect(new Set(all).size).toBe(90);
  });
});
