import { newDb } from 'pg-mem';
import { CallStore, MemoryCallStore } from './calls.store';
import { PostgresCallStore } from './postgres.calls';

// Postgres giả lập trong bộ nhớ để chạy đúng câu SQL.
function postgres(): CallStore {
  const { Pool } = newDb().adapters.createPg();
  return new PostgresCallStore(new Pool());
}

const draft = (number: number, text: string) => ({ number, text, author: 'Cô Ba' });

describe.each([
  ['bộ nhớ', (): CallStore => new MemoryCallStore()],
  ['Postgres', postgres],
])('kho câu rao (%s)', (_label, create) => {
  it('danh sách xếp theo số rồi theo thứ tự thêm', async () => {
    const store = create();
    await store.create('u1', draft(15, 'câu A'));
    await store.create('u1', draft(2, 'câu B'));
    await store.create('u2', draft(15, 'câu C'));
    expect((await store.list()).map((call) => call.text)).toEqual([
      'câu B',
      'câu A',
      'câu C',
    ]);
  });

  it('thêm, xem, sửa, xóa một câu', async () => {
    const store = create();
    const made = await store.create('u1', draft(7, 'bản đầu'));
    expect(await store.find(made.id)).toEqual({ ...draft(7, 'bản đầu'), id: made.id, ownerId: 'u1' });

    const changed = await store.update(made.id, draft(8, 'bản sửa'));
    expect(changed).toMatchObject({ number: 8, text: 'bản sửa', ownerId: 'u1' });

    await store.remove(made.id);
    expect(await store.find(made.id)).toBeNull();
    expect(await store.update(made.id, draft(8, 'muộn'))).toBeNull();
  });

  it('đếm số câu của từng người', async () => {
    const store = create();
    await store.create('u1', draft(1, 'một'));
    await store.create('u1', draft(2, 'hai'));
    await store.create('u2', draft(3, 'ba'));
    expect(await store.countByOwner('u1')).toBe(2);
    expect(await store.countByOwner('khong-co')).toBe(0);
  });
});
