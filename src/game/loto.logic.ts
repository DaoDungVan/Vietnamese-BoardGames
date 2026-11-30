/*
 * Luật lô tô thuần: tạo tờ dò, quay số, kiểm tra kinh.
 * Không phụ thuộc NestJS, dễ test.
 */
import type { Cell, Ticket } from '../shared/protocol';

export type { Cell, Ticket };
export type Rng = () => number;
export type HitPredicate = (n: number) => boolean;

export const COLS = 9;
export const PER_ROW = 5;
export const BLOCKS = 3;
export const BLOCK_ROWS = 3;
export const SHEET_ROWS = BLOCKS * BLOCK_ROWS; // 9
export const PER_SHEET = SHEET_ROWS * PER_ROW; // 45
export const MAX_NUMBER = 90;

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const range = (length: number): number[] => Array.from({ length }, (_, i) => i);
const sum = (numbers: number[]): number => numbers.reduce((a, b) => a + b, 0);

// Cột 0 chứa 1–9, cột 1 chứa 10–19, ..., cột 8 chứa 80–90.
export function columnRange(col: number): [number, number] {
  const lo = col === 0 ? 1 : col * 10;
  const hi = col === COLS - 1 ? MAX_NUMBER : col * 10 + 9;
  return [lo, hi];
}

// Chia số lượng của mỗi cột (4–6) cho 3 khối: mỗi khối mỗi cột 1–3 số, tổng 15.
function splitIntoBlocks(counts: number[], rng: Rng): number[][] {
  for (;;) {
    const blocks = range(BLOCKS).map(() => new Array<number>(COLS).fill(0));
    counts.forEach((count, col) => {
      const parts = new Array<number>(BLOCKS).fill(1);
      for (let rest = count - BLOCKS; rest > 0; ) {
        const b = Math.floor(rng() * BLOCKS);
        if (parts[b] < BLOCK_ROWS) {
          parts[b]++;
          rest--;
        }
      }
      parts.forEach((part, b) => (blocks[b][col] = part));
    });
    if (blocks.every((block) => sum(block) === BLOCK_ROWS * PER_ROW)) return blocks;
  }
}

// Xếp các cột của một khối vào 3 hàng sao cho mỗi hàng đúng 5 số.
// Cột nhiều số xếp trước, vào các hàng còn nhiều chỗ nhất, nên luôn xếp được.
function assignRows(counts: number[], rng: Rng): Set<number>[] {
  const rows = range(BLOCK_ROWS).map(() => new Set<number>());
  const columns = shuffle(range(COLS), rng).sort((a, b) => counts[b] - counts[a]);
  for (const col of columns) {
    shuffle(range(BLOCK_ROWS), rng)
      .sort((a, b) => rows[a].size - rows[b].size)
      .slice(0, counts[col])
      .forEach((r) => rows[r].add(col));
  }
  return rows;
}

function buildSheet(columns: number[][], rng: Rng): Ticket {
  const blocks = splitIntoBlocks(columns.map((c) => c.length), rng);
  const remaining = columns.map((c) => c.slice());
  const sheet: Ticket = range(SHEET_ROWS).map(() => new Array<Cell>(COLS).fill(null));
  blocks.forEach((counts, b) => {
    const rows = assignRows(counts, rng);
    counts.forEach((count, col) => {
      // Giữ thứ tự đã xáo: trên tờ dò thật, số trong cột không xếp tăng dần.
      const numbers = remaining[col].splice(0, count);
      range(BLOCK_ROWS)
        .filter((r) => rows[r].has(col))
        .forEach((r, i) => (sheet[b * BLOCK_ROWS + r][col] = numbers[i]));
    });
  });
  return sheet;
}

// Một cặp tờ dò: mỗi tờ 9 hàng × 9 cột, 45 số; hai tờ gộp lại đủ 90 số, không trùng.
export function createSheetPair(rng: Rng = Math.random): [Ticket, Ticket] {
  const pools = range(COLS).map((col) => {
    const [lo, hi] = columnRange(col);
    return shuffle(range(hi - lo + 1).map((i) => lo + i), rng);
  });
  // Cột đầu có 9 số, cột cuối 11 số, nên tờ thứ nhất lấy 4+6 hoặc 5+5.
  const first = rng() < 0.5 ? 4 : 5;
  const counts = range(COLS).map((col) =>
    col === 0 ? first : col === COLS - 1 ? 10 - first : PER_ROW,
  );
  return [
    buildSheet(pools.map((pool, col) => pool.slice(0, counts[col])), rng),
    buildSheet(pools.map((pool, col) => pool.slice(counts[col])), rng),
  ];
}

// Máy quay số: 1–90, không lặp, theo thứ tự ngẫu nhiên.
export class NumberCaller {
  private readonly pool: number[];
  private readonly called: number[] = [];
  private readonly calledSet = new Set<number>();

  constructor(rng: Rng = Math.random) {
    this.pool = shuffle(range(MAX_NUMBER).map((i) => i + 1), rng);
  }

  draw(): number | null {
    if (this.called.length === MAX_NUMBER) return null;
    const n = this.pool[this.called.length];
    this.called.push(n);
    this.calledSet.add(n);
    return n;
  }

  isCalled(n: number): boolean {
    return this.calledSet.has(n);
  }

  history(): number[] {
    return this.called.slice();
  }

  remaining(): number {
    return MAX_NUMBER - this.called.length;
  }
}

export function rowNumbers(ticket: Ticket, row: number): number[] {
  return ticket[row].filter((n): n is number => n !== null);
}

export function allNumbers(ticket: Ticket): number[] {
  return ticket.flat().filter((n): n is number => n !== null);
}

export function isRowComplete(
  ticket: Ticket,
  row: number,
  isHit: HitPredicate,
): boolean {
  return rowNumbers(ticket, row).every(isHit);
}

// Hàng đầu tiên đủ cả 5 số trong các tờ của một người; null nếu chưa có.
export function findCompleteRow(
  tickets: Ticket[],
  isHit: HitPredicate,
): { sheet: number; row: number } | null {
  for (let sheet = 0; sheet < tickets.length; sheet++) {
    for (let row = 0; row < tickets[sheet].length; row++) {
      if (isRowComplete(tickets[sheet], row, isHit)) return { sheet, row };
    }
  }
  return null;
}
