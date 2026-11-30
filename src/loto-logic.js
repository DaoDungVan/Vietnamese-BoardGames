/*
 * Logic thuần cho lô tô: tạo vé, quay số, kiểm tra lô/kinh.
 * Không đụng DOM. Chạy được trên trình duyệt (window.Loto) và Node (module.exports).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Loto = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const ROWS = 3;
  const COLS = 9;
  const PER_ROW = 5;
  const MAX_NUMBER = 90;
  const PER_TICKET = ROWS * PER_ROW; // 15

  // rng: hàm trả về số trong [0, 1). Truyền vào để test có thể tái lập.
  function shuffle(items, rng) {
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Cột 0 chứa 1–9, cột 1 chứa 10–19, ..., cột 8 chứa 80–90.
  function columnRange(col) {
    const lo = col === 0 ? 1 : col * 10;
    const hi = col === COLS - 1 ? MAX_NUMBER : col * 10 + 9;
    return [lo, hi];
  }

  // Trả về mảng 3 hàng × 9 cột; ô trống là null.
  function createTicket(rng = Math.random) {
    for (;;) {
      // Mỗi hàng chọn đúng 5 cột trong 9 cột.
      const rowCols = [];
      const colCount = new Array(COLS).fill(0);
      for (let r = 0; r < ROWS; r++) {
        const cols = shuffle([...Array(COLS).keys()], rng)
          .slice(0, PER_ROW)
          .sort((a, b) => a - b);
        rowCols.push(cols);
        cols.forEach((c) => colCount[c]++);
      }
      // Mỗi cột phải có ít nhất 1 số; nếu không thì chọn lại.
      if (colCount.some((n) => n === 0)) continue;

      const ticket = Array.from({ length: ROWS }, () => new Array(COLS).fill(null));
      for (let c = 0; c < COLS; c++) {
        const [lo, hi] = columnRange(c);
        const pool = [];
        for (let n = lo; n <= hi; n++) pool.push(n);
        const picked = shuffle(pool, rng)
          .slice(0, colCount[c])
          .sort((a, b) => a - b);
        const rowsInCol = [];
        for (let r = 0; r < ROWS; r++) {
          if (rowCols[r].includes(c)) rowsInCol.push(r);
        }
        rowsInCol.forEach((r, i) => {
          ticket[r][c] = picked[i];
        });
      }
      return ticket;
    }
  }

  // Máy quay số: 1–90, không lặp, theo thứ tự ngẫu nhiên.
  function createCaller(rng = Math.random) {
    const pool = shuffle(Array.from({ length: MAX_NUMBER }, (_, i) => i + 1), rng);
    const called = [];
    const calledSet = new Set();
    return {
      draw() {
        if (called.length === MAX_NUMBER) return null;
        const n = pool[called.length];
        called.push(n);
        calledSet.add(n);
        return n;
      },
      isCalled(n) {
        return calledSet.has(n);
      },
      history() {
        return called.slice();
      },
      remaining() {
        return MAX_NUMBER - called.length;
      },
    };
  }

  function rowNumbers(ticket, row) {
    return ticket[row].filter((n) => n !== null);
  }

  function allNumbers(ticket) {
    return ticket.flat().filter((n) => n !== null);
  }

  // isHit(n) quyết định một số có được tính là đã trúng hay chưa.
  function isRowComplete(ticket, row, isHit) {
    return rowNumbers(ticket, row).every(isHit);
  }

  function isFullComplete(ticket, isHit) {
    return allNumbers(ticket).every(isHit);
  }

  return {
    ROWS,
    COLS,
    PER_ROW,
    MAX_NUMBER,
    PER_TICKET,
    shuffle,
    columnRange,
    createTicket,
    createCaller,
    rowNumbers,
    allNumbers,
    isRowComplete,
    isFullComplete,
  };
});
