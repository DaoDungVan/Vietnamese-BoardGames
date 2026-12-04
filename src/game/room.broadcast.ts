// Gom lượt gửi trạng thái ở phòng đông người. Mỗi lượt gửi cả phòng tốn theo bình
// phương số người, nên 300 người mà mỗi lần bấm lại gửi một lượt là server đứng.
// Phòng nhỏ vẫn gửi ngay như cũ.
export const SMALL_ROOM = 40;
const MS_PER_PLAYER = 5;
const MAX_GAP_MS = 1500;

// Thời gian tối thiểu giữa hai lượt gửi cả phòng.
export const broadcastGap = (players: number): number =>
  players <= SMALL_ROOM ? 0 : Math.min(MAX_GAP_MS, players * MS_PER_PLAYER);

export class RoomBroadcast {
  private readonly sentAt = new Map<string, number>();
  private readonly timers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly send: (code: string) => void,
    private readonly sizeOf: (code: string) => number,
  ) {}

  // Đã lâu chưa gửi thì gửi ngay; vừa gửi xong thì hẹn một lượt gộp.
  request(code: string): void {
    if (this.timers.has(code)) return;
    const gap = broadcastGap(this.sizeOf(code));
    const wait = (this.sentAt.get(code) ?? 0) + gap - Date.now();
    if (gap === 0 || wait <= 0) this.flush(code);
    else this.timers.set(code, setTimeout(() => this.flush(code), wait));
  }

  // true khi còn thay đổi chưa gửi cho cả phòng.
  pending(code: string): boolean {
    return this.timers.has(code);
  }

  forget(code: string): void {
    clearTimeout(this.timers.get(code));
    this.timers.delete(code);
    this.sentAt.delete(code);
  }

  stop(): void {
    for (const code of [...this.timers.keys()]) this.forget(code);
  }

  private flush(code: string): void {
    this.timers.delete(code);
    this.sentAt.set(code, Date.now());
    this.send(code);
  }
}
