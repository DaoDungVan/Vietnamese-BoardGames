import {
  allNumbers,
  columnRange,
  createTicket,
  isFullComplete,
  isRowComplete,
  NumberCaller,
  rowNumbers,
  Rng,
} from './loto.logic';

// Bộ sinh số giả ngẫu nhiên có seed, để test tái lập được.
function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('vé lô tô', () => {
  it('có 3 hàng × 9 cột, mỗi hàng 5 số, tổng 15 số', () => {
    for (let i = 0; i < 300; i++) {
      const t = createTicket(seeded(i + 1));
      expect(t).toHaveLength(3);
      t.forEach((row) => expect(row).toHaveLength(9));
      for (let r = 0; r < 3; r++) expect(rowNumbers(t, r)).toHaveLength(5);
      expect(allNumbers(t)).toHaveLength(15);
    }
  });

  it('mỗi cột có ít nhất 1 số, đúng khoảng của cột, tăng dần', () => {
    for (let i = 0; i < 300; i++) {
      const t = createTicket(seeded(i + 1));
      for (let c = 0; c < 9; c++) {
        const [lo, hi] = columnRange(c);
        const nums = t.map((row) => row[c]).filter((n): n is number => n !== null);
        expect(nums.length).toBeGreaterThanOrEqual(1);
        nums.forEach((n) => {
          expect(n).toBeGreaterThanOrEqual(lo);
          expect(n).toBeLessThanOrEqual(hi);
        });
        expect(nums).toEqual([...nums].sort((a, b) => a - b));
      }
    }
  });

  it('số không lặp và nằm trong 1–90', () => {
    for (let i = 0; i < 300; i++) {
      const nums = allNumbers(createTicket(seeded(i + 1)));
      expect(new Set(nums).size).toBe(nums.length);
      nums.forEach((n) => {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(90);
      });
    }
  });

  it('columnRange: cột 0 là 1–9, cột 8 là 80–90', () => {
    expect(columnRange(0)).toEqual([1, 9]);
    expect(columnRange(1)).toEqual([10, 19]);
    expect(columnRange(8)).toEqual([80, 90]);
  });

  it('lô và kinh kiểm tra đúng theo predicate', () => {
    const t = createTicket(seeded(99));
    const all = () => true;
    expect(isRowComplete(t, 0, all)).toBe(true);
    expect(isFullComplete(t, all)).toBe(true);

    const firstRow = rowNumbers(t, 0);
    const onlyFirstRow = (n: number) => firstRow.includes(n);
    expect(isRowComplete(t, 0, onlyFirstRow)).toBe(true);
    expect(isRowComplete(t, 1, onlyFirstRow)).toBe(false);
    expect(isFullComplete(t, onlyFirstRow)).toBe(false);
  });
});

describe('máy quay số', () => {
  it('quay đủ 90 số, không lặp, rồi trả null', () => {
    const caller = new NumberCaller(seeded(42));
    const seen = new Set<number>();
    for (let i = 0; i < 90; i++) {
      const n = caller.draw() as number;
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(90);
      expect(seen.has(n)).toBe(false);
      seen.add(n);
    }
    expect(seen.size).toBe(90);
    expect(caller.remaining()).toBe(0);
    expect(caller.draw()).toBeNull();
    expect(caller.history()).toHaveLength(90);
  });

  it('isCalled phản ánh đúng số đã quay', () => {
    const caller = new NumberCaller(seeded(7));
    const n = caller.draw() as number;
    expect(caller.isCalled(n)).toBe(true);
    const other = n === 1 ? 2 : 1;
    expect(caller.isCalled(other)).toBe(caller.history().includes(other));
  });
});
