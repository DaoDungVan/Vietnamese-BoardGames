/*
 * Luật lô tô thuần: tạo vé, quay số, kiểm tra lô/kinh.
 * Không phụ thuộc NestJS, dễ test.
 */

export const ROWS = 3;
export const COLS = 9;
export const PER_ROW = 5;
export const MAX_NUMBER = 90;
export const PER_TICKET = ROWS * PER_ROW; // 15

export type Rng = () => number;
export type Cell = number | null;
export type Ticket = Cell[][];
export type HitPredicate = (n: number) => boolean;

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Cột 0 chứa 1–9, cột 1 chứa 10–19, ..., cột 8 chứa 80–90.
export function columnRange(col: number): [number, number] {
  const lo = col === 0 ? 1 : col * 10;
  const hi = col === COLS - 1 ? MAX_NUMBER : col * 10 + 9;
  return [lo, hi];
}

// Vé 3 hàng × 9 cột: 15 số, mỗi hàng 5 số, mỗi cột ít nhất 1 số. Ô trống là null.
export function createTicket(rng: Rng = Math.random): Ticket {
  for (;;) {
    const rowCols: number[][] = [];
    const colCount = new Array<number>(COLS).fill(0);
    for (let r = 0; r < ROWS; r++) {
      const cols = shuffle(
        Array.from({ length: COLS }, (_, i) => i),
        rng,
      )
        .slice(0, PER_ROW)
        .sort((a, b) => a - b);
      rowCols.push(cols);
      cols.forEach((c) => colCount[c]++);
    }
    if (colCount.some((n) => n === 0)) continue;

    const ticket: Ticket = Array.from({ length: ROWS }, () =>
      new Array<Cell>(COLS).fill(null),
    );
    for (let c = 0; c < COLS; c++) {
      const [lo, hi] = columnRange(c);
      const pool: number[] = [];
      for (let n = lo; n <= hi; n++) pool.push(n);
      const picked = shuffle(pool, rng)
        .slice(0, colCount[c])
        .sort((a, b) => a - b);
      const rowsInCol = [0, 1, 2].filter((r) => rowCols[r].includes(c));
      rowsInCol.forEach((r, i) => {
        ticket[r][c] = picked[i];
      });
    }
    return ticket;
  }
}

// Máy quay số: 1–90, không lặp, theo thứ tự ngẫu nhiên.
export class NumberCaller {
  private readonly pool: number[];
  private readonly called: number[] = [];
  private readonly calledSet = new Set<number>();

  constructor(rng: Rng = Math.random) {
    this.pool = shuffle(
      Array.from({ length: MAX_NUMBER }, (_, i) => i + 1),
      rng,
    );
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

export function isFullComplete(ticket: Ticket, isHit: HitPredicate): boolean {
  return allNumbers(ticket).every(isHit);
}
