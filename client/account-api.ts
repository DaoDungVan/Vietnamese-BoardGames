// Gọi API tài khoản của server game.
import type { AccountProfile, LoginResult } from '../src/shared/account';
import { t } from './i18n';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(
  method: string,
  path: string,
  token?: string,
  body?: object,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetch(`/api/account/${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(t('Không gọi được máy chủ. Kiểm tra mạng rồi thử lại.'), 0);
  }
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new ApiError(data?.message ?? t('Máy chủ báo lỗi'), response.status);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const api = {
  login: (credential: string, name?: string) =>
    call<LoginResult>('POST', 'login', undefined, { credential, name }),
  me: (token: string) => call<AccountProfile>('GET', 'me', token),
  rename: (token: string, name: string) =>
    call<AccountProfile>('PUT', 'name', token, { name }),
  logout: (token: string) => call<void>('POST', 'logout', token),
};
