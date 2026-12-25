// Cho trình duyệt giữ file giao diện đã tải. Link mang ?v=<mã nội dung> nên bản mới
// đổi link, trình duyệt tải lại ngay. Chỉ bật ở production: khi đang sửa code thì
// luôn hỏi lại server.
import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import type { ServerResponse } from 'http';
import { join } from 'path';

const YEAR = 'public, max-age=31536000, immutable';
// esbuild ghi mã nội dung vào tên file font.
const HASHED_NAME = /-[A-Z0-9]{8}\.woff2?$/;
const VERSIONED = ['app.js', 'app.css', 'site.css', 'calls.js'];

export function assetVersion(publicDir: string): string {
  const hash = createHash('sha1');
  for (const name of VERSIONED) {
    try {
      hash.update(readFileSync(join(publicDir, 'js', name)));
    } catch {
      // Chưa build thì thôi, link vẫn dùng được.
    }
  }
  return hash.digest('hex').slice(0, 10);
}

export function cacheHeaders(response: ServerResponse, filePath: string): void {
  if (process.env.NODE_ENV !== 'production') return;
  const url = (response as ServerResponse & { req?: { url?: string } }).req?.url ?? '';
  if (url.includes('?v=') || HASHED_NAME.test(filePath)) {
    response.setHeader('Cache-Control', YEAR);
  }
}
