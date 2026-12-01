// Đồng bộ tài khoản chỉ bật khi có đủ cơ sở dữ liệu và đăng nhập Google.
export const googleClientId = (): string => process.env.GOOGLE_CLIENT_ID?.trim() ?? '';

export const databaseUrl = (): string => process.env.DATABASE_URL?.trim() ?? '';

export const accountSyncEnabled = (): boolean =>
  Boolean(googleClientId() && databaseUrl());
