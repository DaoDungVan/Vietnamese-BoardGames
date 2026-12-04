import { NestExpressApplication } from '@nestjs/platform-express';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { join } from 'path';
import { assetVersion, cacheHeaders } from './pages/assets';

// Cấu hình dùng chung cho main.ts và test e2e.
export function configureApp(app: NestExpressApplication): void {
  // Cả src/ lẫn dist/ đều nằm ngay dưới thư mục gốc.
  const root = join(__dirname, '..');
  app.useWebSocketAdapter(new IoAdapter(app));
  app.useStaticAssets(join(root, 'public'), { setHeaders: cacheHeaders });
  // Dùng trong views để gắn ?v= vào link file giao diện.
  app.setLocal('assetVersion', assetVersion(join(root, 'public')));
  app.setBaseViewsDir(join(root, 'views'));
  app.setViewEngine('ejs');
}
