import { readGoogleProfile } from './google-profile';

const CLIENT = 'test.apps.googleusercontent.com';
const NOW = 1_800_000_000_000;

// Token giả chỉ có phần dữ liệu đúng định dạng.
function token(payload: object): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `header.${body}.signature`;
}

const valid = { aud: CLIENT, sub: '123', exp: NOW / 1000 + 60, name: 'Đào Văn Dũng' };

describe('đọc hồ sơ Google', () => {
  it('lấy được mã tài khoản và tên có dấu tiếng Việt', () => {
    expect(readGoogleProfile(token(valid), CLIENT, NOW)).toEqual({
      id: '123',
      name: 'Đào Văn Dũng',
    });
  });

  it('chỉ nhận ảnh đại diện dạng https', () => {
    const picture = 'https://lh3.googleusercontent.com/a/anh';
    expect(readGoogleProfile(token({ ...valid, picture }), CLIENT, NOW)?.picture).toBe(
      picture,
    );
    expect(
      readGoogleProfile(token({ ...valid, picture: 'javascript:alert(1)' }), CLIENT, NOW),
    ).not.toHaveProperty('picture');
  });

  it('không có tên đầy đủ thì dùng tên gọi', () => {
    const profile = readGoogleProfile(
      token({ ...valid, name: undefined, given_name: 'Dũng' }),
      CLIENT,
      NOW,
    );
    expect(profile?.name).toBe('Dũng');
  });

  it.each([
    ['token của ứng dụng khác', token({ ...valid, aud: 'other' })],
    ['token hết hạn', token({ ...valid, exp: NOW / 1000 - 1 })],
    ['thiếu mã tài khoản', token({ ...valid, sub: undefined })],
    ['thiếu tên', token({ ...valid, name: '  ' })],
    ['chuỗi rác', 'khong-phai-token'],
  ])('bỏ qua %s', (_label, credential) => {
    expect(readGoogleProfile(credential, CLIENT, NOW)).toBeNull();
  });
});
