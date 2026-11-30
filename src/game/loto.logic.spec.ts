import {
  allNumbers,
  columnRange,
  createSheetPair,
  findCompleteRow,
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

const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

describe('tờ dò lô tô', () => {
  it('mỗi tờ 9 hàng × 9 cột, mỗi hàng 5 số, tổng 45 số', () => {
    for (const seed of SEEDS) {
      for (const sheet of createSheetPair(seeded(seed))) {
        expect(sheet).toHaveLength(9);
        sheet.forEach((row, r) => {
          expect(row).toHaveLength(9);
          expect(rowNumbers(sheet, r)).toHaveLength(5);
        });
        expect(allNumbers(sheet)).toHaveLength(45);
      }
    }
  });

  it('hai tờ gộp lại đủ 90 số, không số nào trùng', () => {
    const expected = Array.from({ length: 90 }, (_, i) => i + 1);
    for (const seed of SEEDS) {
      const numbers = createSheetPair(seeded(seed)).flatMap(allNumbers);
      expect(numbers.sort((a, b) => a - b)).toEqual(expected);
    }
  });

  it('số nằm đúng cột; mỗi khối 3 hàng thì cột nào cũng có 1–3 số', () => {
    for (const seed of SEEDS) {
      for (const sheet of createSheetPair(seeded(seed))) {
        for (let c = 0; c < 9; c++) {
          const [lo, hi] = columnRange(c);
          for (let block = 0; block < 3; block++) {
            const numbers = sheet
              .slice(block * 3, block * 3 + 3)
              .map((row) => row[c])
              .filter((n): n is number => n !== null);
            expect(numbers.length).toBeGreaterThanOrEqual(1);
            expect(numbers.length).toBeLessThanOrEqual(3);
            numbers.forEach((n) => {
              expect(n).toBeGreaterThanOrEqual(lo);
              expect(n).toBeLessThanOrEqual(hi);
            });
          }
        }
      }
    }
  });

  it('sắp xếp ngẫu nhiên: số trong cột không bị ép tăng dần, mỗi tờ một khác', () => {
    const [sheet] = createSheetPair(seeded(1));
    const columns = Array.from({ length: 9 }, (_, c) =>
      sheet.map((row) => row[c]).filter((n): n is number => n !== null),
    );
    expect(
      columns.some((col) => col.join() !== [...col].sort((a, b) => a - b).join()),
    ).toBe(true);

    const distinct = new Set(SEEDS.map((s) => JSON.stringify(createSheetPair(seeded(s)))));
    expect(distinct.size).toBe(SEEDS.length);
  });

  it('columnRange: cột 0 là 1–9, cột 8 là 80–90', () => {
    expect(columnRange(0)).toEqual([1, 9]);
    expect(columnRange(1)).toEqual([10, 19]);
    expect(columnRange(8)).toEqual([80, 90]);
  });

  it('kinh: tìm đúng hàng đủ số trên bất kỳ tờ nào', () => {
    const sheets = createSheetPair(seeded(99));
    const target = new Set(rowNumbers(sheets[1], 6));
    expect(findCompleteRow(sheets, (n) => target.has(n))).toEqual({ sheet: 1, row: 6 });
    expect(isRowComplete(sheets[1], 6, (n) => target.has(n))).toBe(true);

    target.delete(rowNumbers(sheets[1], 6)[0]);
    expect(findCompleteRow(sheets, (n) => target.has(n))).toBeNull();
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
