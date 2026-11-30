// Kiểu dữ liệu dùng chung giữa server (src/) và trình duyệt (client/).
// Chỉ chứa type, không chứa code chạy.

export type Cell = number | null;
// Các hàng của một tờ lô tô, mỗi hàng 9 ô.
export type Ticket = Cell[][];

export type SheetColor = 'blue' | 'pink' | 'yellow' | 'green' | 'orange' | 'purple';

export interface Sheet {
  color: SheetColor;
  rows: Ticket;
}

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface PlayerInfo {
  name: string;
  isHost: boolean;
  // false khi đang mất kết nối.
  online: boolean;
}

// Trạng thái phòng gửi riêng cho từng người chơi qua sự kiện room:state.
export interface RoomView {
  code: string;
  // Mã bí mật của riêng người nhận, dùng để vào lại đúng chỗ.
  token: string;
  status: RoomStatus;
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
}
