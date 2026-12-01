// Kiểu dữ liệu của API tài khoản (/api/account).
export interface AccountProfile {
  name: string;
  picture?: string;
}

export interface LoginResult extends AccountProfile {
  // Mã phiên đăng nhập, trình duyệt gửi kèm khi đọc hoặc đổi tên.
  token: string;
}
