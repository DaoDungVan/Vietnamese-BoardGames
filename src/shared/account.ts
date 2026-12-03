// Kiểu dữ liệu của API tài khoản (/api/account).
export interface AccountProfile {
  name: string;
  picture?: string;
  // true với tài khoản được mở event đặc biệt.
  eventOwner?: boolean;
}

export interface LoginResult extends AccountProfile {
  // Mã phiên đăng nhập, trình duyệt gửi kèm khi đọc hoặc đổi tên.
  token: string;
}
