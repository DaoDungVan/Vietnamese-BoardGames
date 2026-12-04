// Bảng điểm cộng dồn và lịch sử ván của một trò trong một phòng.
import type { HistoryEntry, ScoreRow } from '../../shared/games';

const HISTORY_MAX = 30;

export interface Board {
  // Khóa là token để đổi tên hay vào lại vẫn đúng người.
  rows: Map<string, ScoreRow>;
  history: HistoryEntry[];
}

export const createBoard = (): Board => ({ rows: new Map(), history: [] });

function row(board: Board, token: string, name: string): ScoreRow {
  let found = board.rows.get(token);
  if (!found) {
    found = { name, net: 0, rounds: 0, drops: 0 };
    board.rows.set(token, found);
  }
  return found;
}

export function addResult(board: Board, token: string, name: string, delta: number): void {
  const found = row(board, token, name);
  found.net += delta;
  found.rounds++;
}

export function addDrop(board: Board, token: string, name: string): void {
  row(board, token, name).drops++;
}

export function addHistory(board: Board, entry: HistoryEntry): void {
  board.history.unshift(entry);
  board.history.length = Math.min(board.history.length, HISTORY_MAX);
}

export const scoreRows = (board: Board): ScoreRow[] =>
  Array.from(board.rows.values(), (r) => ({ ...r })).sort((a, b) => b.net - a.net);

export function formatDelta(delta: number): string {
  if (delta === 0) return 'huề';
  return delta > 0 ? `+${delta}` : `−${-delta}`;
}
