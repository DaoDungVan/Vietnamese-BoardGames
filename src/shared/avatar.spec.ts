import { isAvatarUrl } from './avatar';

describe('địa chỉ ảnh đại diện', () => {
  it('nhận ảnh trên máy chủ ảnh của Google', () => {
    expect(isAvatarUrl('https://lh3.googleusercontent.com/a/ACg8ocK_x-1=s96-c')).toBe(true);
  });

  it.each([
    'http://lh3.googleusercontent.com/a/anh',
    'https://example.com/anh.png',
    'https://lh3.googleusercontent.com.example.com/a/anh',
    'https://example.com/?u=https://lh3.googleusercontent.com/a',
    'https://lh3.googleusercontent.com/a/anh" onerror="alert(1)',
    'javascript:alert(1)',
    `https://lh3.googleusercontent.com/${'a'.repeat(500)}`,
    '',
    undefined,
    42,
  ])('từ chối %p', (value) => {
    expect(isAvatarUrl(value)).toBe(false);
  });
});
