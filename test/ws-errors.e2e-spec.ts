import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { io, Socket } from 'socket.io-client';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('Lỗi nhập liệu qua socket (e2e)', () => {
  let app: NestExpressApplication;
  let socket: Socket;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    const port = (app.getHttpServer().address() as { port: number }).port;
    socket = io(`http://127.0.0.1:${port}`, { transports: ['websocket'], forceNew: true });
    await new Promise<void>((resolve) => socket.on('connect', () => resolve()));
  });

  afterAll(async () => {
    socket.disconnect();
    await app.close();
  });

  function answer(event: string, body: unknown): Promise<string> {
    return new Promise((resolve) => {
      socket.once('exception', ({ message }: { message: string }) => resolve(message));
      socket.emit(event, body);
    });
  }

  it('tạo phòng chưa nhập tên thì báo nhập tên', async () => {
    expect(await answer('room:create', { name: '' })).toBe('Vui lòng nhập tên');
  });

  it('vào phòng với mã sai thì báo mã sai', async () => {
    expect(await answer('room:join', { code: '12', name: 'An' })).toBe(
      'Mã phòng gồm đúng 6 chữ số',
    );
  });
});
