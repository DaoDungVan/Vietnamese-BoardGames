import { diceSentence, handSentence } from './table-words';

describe('câu đọc bầu cua, xì dách', () => {
  it('gộp con giống nhau và có chữ dẫn', () => {
    expect(diceSentence(['cua', 'nai', 'cua'])).toBe('Mở bát. Hai con cua. Một con nai.');
    expect(diceSentence(['bau', 'bau', 'bau'])).toBe('Mở bát. Ba trái bầu.');
  });

  it('tiếng Hoa dùng đúng lượng từ', () => {
    expect(diceSentence(['ca', 'ga', 'ca'], 'zh')).toBe('开盅。两条鱼。一只鸡。');
    expect(handSentence('小明', 'Quắc 24', 'zh')).toBe('小明爆牌了。');
    expect(handSentence('庄家', 'Ngũ linh 19', 'zh')).toBe('庄家拿到五小龙。');
  });

  it('đọc tên bài thành câu, bỏ số điểm', () => {
    expect(handSentence('Văn', 'Quắc 24')).toBe('Văn bị quắc rồi.');
    expect(handSentence('Cái', 'Ngũ linh 19')).toBe('Cái được ngũ linh.');
    expect(handSentence('An', 'Xì dách')).toBe('An được xì dách.');
  });
});
