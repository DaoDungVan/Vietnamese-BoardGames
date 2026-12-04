// Kiểu dữ liệu dùng chung giữa server (src/) và trình duyệt (client/).
// Chỉ chứa type, không chứa code chạy.

import type { GameKind, TableView } from './games';

export type Cell = number | null;
// Các hàng của một tờ lô tô, mỗi hàng 9 ô.
export type Ticket = Cell[][];

export type SheetColor = 'blue' | 'pink' | 'yellow' | 'green' | 'orange' | 'purple';

export interface Sheet {
  color: SheetColor;
  rows: Ticket;
}

export type RoomStatus = 'waiting' | 'playing' | 'finished';

// Số tờ mỗi người chơi trong một ván, do chủ phòng chọn.
export type SheetCount = 1 | 2;

// Kiểu event: một ván loại dần, hoặc nhiều ván.
export type EventMode = 'single' | 'rounds';

// Trạng thái event đặc biệt, riêng cho người nhận.
export interface EventView {
  mode: EventMode;
  started: boolean;
  // Người nhận đã bị Kinh, đang ngồi xem.
  out: boolean;
  // Số người chưa bị Kinh.
  alive: number;
  // Người được uống free.
  champion: string | null;
  lastOut: string[];
  // Tăng mỗi đợt có người bị Kinh.
  outWave: number;
}

export interface PlayerInfo {
  // Mã công khai để chỉ người này (khác token bí mật).
  id: string;
  name: string;
  isCai: boolean;
  // Đã bị Kinh trong event.
  out: boolean;
  isHost: boolean;
  // false khi đang mất kết nối.
  online: boolean;
  // Đã chọn tờ (chỉ có ý nghĩa khi ván chơi 1 tờ).
  chosen: boolean;
  // Ảnh Google của người đã đăng nhập.
  avatar?: string;
}

// Trạng thái phòng gửi riêng cho từng người chơi qua sự kiện room:state.
export interface RoomView {
  code: string;
  game: GameKind;
  // null khi đang chơi lô tô.
  table: TableView | null;
  // Mã bí mật của riêng người nhận, dùng để vào lại đúng chỗ.
  token: string;
  status: RoomStatus;
  // Ván đang tạm dừng, không ra số.
  paused: boolean;
  // Người nhận được bấm tạm dừng / quay tiếp (chủ phòng, hoặc bất kỳ ai khi chủ rớt mạng).
  canPause: boolean;
  // Ván thứ mấy trong phòng; đổi số nghĩa là tờ dò đã được phát lại.
  round: number;
  sheetCount: SheetCount;
  // Tờ người nhận đã chọn (0 hoặc 1) khi chơi 1 tờ; null nếu chưa chọn.
  chosen: number | null;
  isHost: boolean;
  you: string;
  players: PlayerInfo[];
  sheets: Sheet[];
  marks: number[];
  history: number[];
  latest: number | null;
  remaining: number;
  winner: string | null;
  notes: string[];
  // null ở phòng thường.
  event: EventView | null;
}

// Server trả lời mỗi lần bấm số (ack của game:mark): các số đang được đánh.
// null khi kết nối này không còn chỗ trong phòng nào.
export interface MarkReply {
  marks: number[] | null;
}
