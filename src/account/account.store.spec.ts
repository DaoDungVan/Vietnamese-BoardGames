import { newDb } from 'pg-mem';
import { AccountStore, MemoryAccountStore } from './account.store';
import { PostgresAccountStore } from './postgres.store';

// Postgres giả lập trong bộ nhớ để chạy đúng câu SQL.
function postgres(): AccountStore {
  const { Pool } = newDb().adapters.createPg();
  return new PostgresAccountStore(new Pool());
}

const LATER = new Date(Date.now() + 60_000);
const EARLIER = new Date(Date.now() - 60_000);
const google = { id: 'g1', name: 'Tên Google', picture: 'https://lh3.googleusercontent.com/a/1' };

describe.each([
  ['bộ nhớ', (): AccountStore => new MemoryAccountStore()],
  ['Postgres', postgres],
])('kho tài khoản (%s)', (_label, create) => {
  it('đăng nhập lần đầu lưu tên; lần sau giữ tên đã đổi và cập nhật ảnh', async () => {
    const store = create();
    expect((await store.saveLogin(google)).name).toBe('Tên Google');
    await store.rename('g1', 'Chú Tư');

    const again = await store.saveLogin({
      id: 'g1',
      name: 'Tên khác',
      picture: 'https://lh3.googleusercontent.com/a/2',
    });
    expect(again).toEqual({
      id: 'g1',
      name: 'Chú Tư',
      picture: 'https://lh3.googleusercontent.com/a/2',
    });
  });

  it('tìm được tài khoản theo phiên còn hạn, thấy tên mới nhất', async () => {
    const store = create();
    await store.saveLogin(google);
    await store.createSession('may-tinh', 'g1', LATER);
    await store.createSession('dien-thoai', 'g1', LATER);
    await store.rename('g1', 'Đổi ở máy tính');
    expect((await store.findBySession('dien-thoai', new Date()))?.name).toBe(
      'Đổi ở máy tính',
    );
    expect(await store.findBySession('khong-co', new Date())).toBeNull();
  });

  it('phiên hết hạn hoặc đã đăng xuất thì không dùng được', async () => {
    const store = create();
    await store.saveLogin(google);
    await store.createSession('cu', 'g1', EARLIER);
    await store.createSession('moi', 'g1', LATER);
    expect(await store.findBySession('cu', new Date())).toBeNull();

    await store.deleteSession('moi');
    expect(await store.findBySession('moi', new Date())).toBeNull();
  });

  it('email của chủ event được lưu theo lần đăng nhập mới nhất', async () => {
    const store = create();
    await store.saveLogin(google);
    await store.createSession('s', 'g1', LATER);
    expect((await store.findBySession('s', new Date()))?.email).toBeUndefined();
    await store.saveLogin({ ...google, email: 'chu@example.com' });
    expect((await store.findBySession('s', new Date()))?.email).toBe('chu@example.com');
  });

  it('tài khoản không có ảnh vẫn lưu được', async () => {
    const store = create();
    expect((await store.saveLogin({ id: 'g2', name: 'An' })).picture).toBeUndefined();
  });
});
