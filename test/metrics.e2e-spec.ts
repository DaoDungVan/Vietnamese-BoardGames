import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { RoomService } from '../src/game/room.service';

async function start() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const port = (app.getHttpServer().address() as { port: number }).port;
  return { app, base: `http://127.0.0.1:${port}` };
}

describe('/metrics (e2e)', () => {
  const before = process.env.METRICS;
  afterEach(() => {
    if (before === undefined) delete process.env.METRICS;
    else process.env.METRICS = before;
  });

  it('mặc định tắt', async () => {
    delete process.env.METRICS;
    const { app, base } = await start();
    expect((await fetch(`${base}/metrics`)).status).toBe(404);
    await app.close();
  });

  it('bật thì có số request, thời gian xử lý, số phòng và số người', async () => {
    process.env.METRICS = 'on';
    const { app, base } = await start();
    const rooms = app.get(RoomService);
    const code = rooms.createRoom('may-1', 'An');
    rooms.joinRoom('may-2', code, 'Bình');
    await fetch(`${base}/api/health`);

    const response = await fetch(`${base}/metrics`);
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).toContain('loto_rooms 1');
    expect(text).toContain('loto_players_connected 2');
    expect(text).toMatch(
      /http_request_duration_seconds_count\{method="GET",route="\/api\/health",status="200"\} \d/,
    );
    rooms.leave('may-1');
    rooms.leave('may-2');
    await app.close();
  });
});
