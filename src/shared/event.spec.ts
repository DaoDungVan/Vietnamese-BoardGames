import { EVENT_CODE, normalizeCode, ROOM_CODE } from './event';

describe('mã phòng', () => {
  it.each(['CHAGEE', 'chagee', ' Chagee ', 'chagê', 'CHAGÊ', 'chage\u0302'])(
    'gõ "%s" đều ra mã event',
    (typed) => {
      expect(normalizeCode(typed)).toBe(EVENT_CODE);
    },
  );

  it('chỉ nhận 6 chữ số hoặc đúng mã event', () => {
    expect(ROOM_CODE.test('123456')).toBe(true);
    expect(ROOM_CODE.test(EVENT_CODE)).toBe(true);
    expect(ROOM_CODE.test('CHAGEX')).toBe(false);
    expect(ROOM_CODE.test('12345')).toBe(false);
  });
});
