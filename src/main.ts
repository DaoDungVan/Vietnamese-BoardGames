import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  // 0.0.0.0 để máy khác trong mạng và dịch vụ hosting truy cập được.
  // Sau Nginx trên VPS thì đặt HOST=127.0.0.1 để cổng này không lộ ra internet.
  await app.listen(process.env.PORT ?? 3000, process.env.HOST ?? '0.0.0.0');
}

bootstrap();
