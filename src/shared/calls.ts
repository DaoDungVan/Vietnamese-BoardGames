// Kiểu và giới hạn của API câu rao số (/api/calls), dùng cả server lẫn trình duyệt.
export const CALL_NUMBER_MIN = 1;
export const CALL_NUMBER_MAX = 90;
export const CALL_TEXT_MAX = 200;

export interface CallLine {
  id: number;
  number: number;
  text: string;
  // Tên người thêm, ghi theo lần thêm hoặc sửa gần nhất.
  author: string;
  // true nếu người đang hỏi được sửa, xóa câu này.
  mine: boolean;
}
