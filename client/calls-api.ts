// Gọi API câu rao số của server game.
import type { CallLine } from '../src/shared/calls';
import { ApiError } from './account-api';
import { st, t } from './i18n';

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
    response = await fetch(`/api/calls${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(t('Không gọi được máy chủ. Kiểm tra mạng rồi thử lại.'), 0);
  }
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as {
      message?: string | string[];
    } | null;
    // Lỗi kiểm tra dữ liệu trả về nhiều câu, chỉ cần câu đầu.
    const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
    throw new ApiError(message ? st(message) : t('Máy chủ báo lỗi'), response.status);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const callsApi = {
  list: (token?: string) => call<CallLine[]>('GET', '', token),
  create: (token: string, number: number, text: string) =>
    call<CallLine>('POST', '', token, { number, text }),
  update: (token: string, id: number, number: number, text: string) =>
    call<CallLine>('PUT', `/${id}`, token, { number, text }),
  remove: (token: string, id: number) => call<void>('DELETE', `/${id}`, token),
};
