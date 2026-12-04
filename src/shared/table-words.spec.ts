import { diceSentence, handSentence } from './table-words';

describe('câu đọc bầu cua, xì dách', () => {
  it('gộp con giống nhau và có chữ dẫn', () => {
    expect(diceSentence(['cua', 'nai', 'cua'])).toBe('Mở bát. Hai con cua. Một con nai.');
    expect(diceSentence(['bau', 'bau', 'bau'])).toBe('Mở bát. Ba trái bầu.');
  });

  it('đọc tên bài thành câu, bỏ số điểm', () => {
    expect(handSentence('Văn', 'Quắc 24')).toBe('Văn bị quắc rồi.');
    expect(handSentence('Cái', 'Ngũ linh 19')).toBe('Cái được ngũ linh.');
    expect(handSentence('An', 'Xì dách')).toBe('An được xì dách.');
  });
});
