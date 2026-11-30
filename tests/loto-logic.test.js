const { test } = require('node:test');
const assert = require('node:assert/strict');
const Loto = require('../src/loto-logic.js');

// Bộ sinh số giả ngẫu nhiên có seed, để test tái lập được.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const isHitAll = () => true;

test('vé có 3 hàng × 9 cột, mỗi hàng 5 số, tổng 15 số', () => {
  for (let i = 0; i < 300; i++) {
    const t = Loto.createTicket(seeded(i + 1));
    assert.equal(t.length, 3);
    t.forEach((row) => assert.equal(row.length, 9));
    t.forEach((row, r) => assert.equal(Loto.rowNumbers(t, r).length, 5));
    assert.equal(Loto.allNumbers(t).length, 15);
  }
});

test('mỗi cột có ít nhất 1 số và số nằm đúng khoảng của cột', () => {
  for (let i = 0; i < 300; i++) {
    const t = Loto.createTicket(seeded(i + 1));
    for (let c = 0; c < 9; c++) {
      const [lo, hi] = Loto.columnRange(c);
      const nums = t.map((row) => row[c]).filter((n) => n !== null);
      assert.ok(nums.length >= 1, `cột ${c} trống (seed ${i + 1})`);
      nums.forEach((n) => assert.ok(n >= lo && n <= hi, `số ${n} sai khoảng cột ${c}`));
      assert.deepEqual([...nums].sort((a, b) => a - b), nums, `cột ${c} chưa tăng dần`);
    }
  }
});

test('số không lặp trong một vé và nằm trong 1–90', () => {
  for (let i = 0; i < 300; i++) {
    const nums = Loto.allNumbers(Loto.createTicket(seeded(i + 1)));
    assert.equal(new Set(nums).size, nums.length);
    nums.forEach((n) => assert.ok(n >= 1 && n <= 90));
  }
});

test('columnRange: cột 0 là 1–9, cột 8 là 80–90', () => {
  assert.deepEqual(Loto.columnRange(0), [1, 9]);
  assert.deepEqual(Loto.columnRange(1), [10, 19]);
  assert.deepEqual(Loto.columnRange(8), [80, 90]);
});

test('máy quay ra đủ 90 số, không lặp, rồi trả null', () => {
  const caller = Loto.createCaller(seeded(42));
  const seen = new Set();
  for (let i = 0; i < 90; i++) {
    const n = caller.draw();
    assert.ok(n >= 1 && n <= 90);
    assert.ok(!seen.has(n), `số ${n} bị lặp`);
    seen.add(n);
  }
  assert.equal(seen.size, 90);
  assert.equal(caller.remaining(), 0);
  assert.equal(caller.draw(), null);
  assert.equal(caller.history().length, 90);
});

test('isCalled phản ánh đúng số đã quay', () => {
  const caller = Loto.createCaller(seeded(7));
  const n = caller.draw();
  assert.equal(caller.isCalled(n), true);
  const other = n === 1 ? 2 : 1;
  assert.equal(caller.isCalled(other), caller.history().includes(other));
});

test('isRowComplete / isFullComplete theo predicate', () => {
  const t = Loto.createTicket(seeded(99));
  assert.equal(Loto.isRowComplete(t, 0, isHitAll), true);
  assert.equal(Loto.isFullComplete(t, isHitAll), true);

  const firstRow = Loto.rowNumbers(t, 0);
  const onlyFirstRow = (n) => firstRow.includes(n);
  assert.equal(Loto.isRowComplete(t, 0, onlyFirstRow), true);
  assert.equal(Loto.isRowComplete(t, 1, onlyFirstRow), false);
  assert.equal(Loto.isFullComplete(t, onlyFirstRow), false);
});

test('lô: hàng đủ 5 số thì ăn lô; thiếu một số thì không', () => {
  const t = Loto.createTicket(seeded(5));
  const row = Loto.rowNumbers(t, 2);
  const hit = new Set(row);
  assert.equal(Loto.isRowComplete(t, 2, (n) => hit.has(n)), true);
  hit.delete(row[0]);
  assert.equal(Loto.isRowComplete(t, 2, (n) => hit.has(n)), false);
});

test('kinh: cần đủ cả 15 số', () => {
  const t = Loto.createTicket(seeded(11));
  const all = new Set(Loto.allNumbers(t));
  assert.equal(Loto.isFullComplete(t, (n) => all.has(n)), true);
  all.delete(Loto.allNumbers(t)[14]);
  assert.equal(Loto.isFullComplete(t, (n) => all.has(n)), false);
});
