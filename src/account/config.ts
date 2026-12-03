// Đồng bộ tài khoản chỉ bật khi có đủ cơ sở dữ liệu và đăng nhập Google.
export const googleClientId = (): string => process.env.GOOGLE_CLIENT_ID?.trim() ?? '';

// Gmail của chủ event đặc biệt. Chỉ đặt trên Render, không ghi vào repo công khai.
export const eventOwnerEmail = (): string =>
  process.env.EVENT_OWNER_EMAIL?.trim().toLowerCase() ?? '';

export const databaseUrl = (): string => process.env.DATABASE_URL?.trim() ?? '';

export const accountSyncEnabled = (): boolean =>
  Boolean(googleClientId() && databaseUrl());
