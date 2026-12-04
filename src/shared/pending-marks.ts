// Những lần chạm đã gửi đi mà server chưa trả lời. Server bật hoặc tắt dấu theo
// từng lần chạm, nên số nào còn chờ lẻ lần thì hiện ngược với server.
export class PendingMarks {
  private readonly waiting = new Map<number, number>();

  tap(n: number): void {
    this.waiting.set(n, (this.waiting.get(n) ?? 0) + 1);
  }

  // Server đã trả lời (hoặc bỏ cuộc) cho một lần chạm.
  settle(n: number): void {
    const left = (this.waiting.get(n) ?? 0) - 1;
    if (left > 0) this.waiting.set(n, left);
    else this.waiting.delete(n);
  }

  clear(): void {
    this.waiting.clear();
  }

  // Các số cần hiện dấu: của server, cộng những lần chạm đang chờ.
  shown(server: readonly number[]): Set<number> {
    const marks = new Set(server);
    for (const [n, times] of this.waiting) {
      if (times % 2 === 0) continue;
      if (marks.has(n)) marks.delete(n);
      else marks.add(n);
    }
    return marks;
  }
}
