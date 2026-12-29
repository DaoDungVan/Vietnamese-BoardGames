import { pickCall } from './calls';

const line = (number: number, text: string) => ({ id: number, number, text, author: 'Ba', mine: false });
const lines = [line(7, 'Bảy nổi'), line(8, 'Cái còng'), line(8, 'Tám tiếng')];

describe('pickCall', () => {
  it('trả về câu rao của đúng số', () => {
    expect(pickCall(lines, 7, 1)).toBe('Bảy nổi');
  });

  it('số chưa có câu thì trả về chuỗi rỗng', () => {
    expect(pickCall(lines, 9, 1)).toBe('');
    expect(pickCall(lines, null, 0)).toBe('');
  });

  it('nhiều câu thì luân phiên theo lượt, máy nào cũng chọn giống nhau', () => {
    expect(pickCall(lines, 8, 0)).toBe('Cái còng');
    expect(pickCall(lines, 8, 1)).toBe('Tám tiếng');
    expect(pickCall(lines, 8, 2)).toBe('Cái còng');
  });
});
