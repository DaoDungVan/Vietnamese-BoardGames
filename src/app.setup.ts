import { NestExpressApplication } from '@nestjs/platform-express';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';
import { join } from 'path';
import { measureRequests, metricsEnabled } from './metrics/metrics';
import { assetVersion, cacheHeaders } from './pages/assets';

// Phát hiện kết nối chết sau tối đa 18 giây (mặc định socket.io là 45 giây),
// để điện thoại rớt mạng ngầm không đứng ở số cũ quá lâu.
export const PING = { pingInterval: 10_000, pingTimeout: 8_000 };

class GameIoAdapter extends IoAdapter {
  createIOServer(port: number, options?: ServerOptions) {
    return super.createIOServer(port, { ...options, ...PING });
  }
}

// Cấu hình dùng chung cho main.ts và test e2e.
export function configureApp(app: NestExpressApplication): void {
  // Cả src/ lẫn dist/ đều nằm ngay dưới thư mục gốc.
  const root = join(__dirname, '..');
  app.useWebSocketAdapter(new GameIoAdapter(app));
  if (metricsEnabled()) app.use(measureRequests());
  app.useStaticAssets(join(root, 'public'), { setHeaders: cacheHeaders });
  // Dùng trong views để gắn ?v= vào link file giao diện.
  app.setLocal('assetVersion', assetVersion(join(root, 'public')));
  app.setBaseViewsDir(join(root, 'views'));
  app.setViewEngine('ejs');
}
