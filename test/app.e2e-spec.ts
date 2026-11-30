import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { join } from 'path';
import { io, Socket } from 'socket.io-client';
import { AppModule } from '../src/app.module';
import { DRAW_INTERVAL_MS } from '../src/game/room.service';

interface RoomView {
  code: string;
  status: string;
  isHost: boolean;
  you: string;
  players: { name: string; isHost: boolean }[];
  history: number[];
}

describe('Phòng lô tô realtime (e2e)', () => {
  let app: INestApplication;
  let url: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DRAW_INTERVAL_MS)
      .useValue(30)
      .compile();
    const http = moduleRef.createNestApplication<NestExpressApplication>();
    app = http;
    http.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    http.useWebSocketAdapter(new IoAdapter(http));
    http.useStaticAssets(join(__dirname, '..', 'public'));
    await app.listen(0, '127.0.0.1');
    const port = (app.getHttpServer().address() as { port: number }).port;
    url = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    sockets.forEach((s) => s.disconnect());
    await app.close();
  });

  function connect(): Promise<Socket> {
    return new Promise((resolve, reject) => {
      const s = io(url, { transports: ['websocket'], forceNew: true });
      sockets.push(s);
      s.on('connect', () => resolve(s));
      s.on('connect_error', reject);
    });
  }

  // Đợi trạng thái phòng thỏa điều kiện. Gọi trước khi emit để không bỏ lỡ sự kiện.
  function waitState(
    s: Socket,
    pred: (v: RoomView) => boolean = () => true,
    timeout = 3000,
  ): Promise<RoomView> {
    return new Promise((resolve, reject) => {
      const handler = (v: RoomView) => {
        if (pred(v)) {
          clearTimeout(timer);
          s.off('room:state', handler);
          resolve(v);
        }
      };
      const timer = setTimeout(() => {
        s.off('room:state', handler);
        reject(new Error('Hết thời gian chờ room:state'));
      }, timeout);
      s.on('room:state', handler);
    });
  }

  function waitEvent<T>(s: Socket, event: string, timeout = 3000): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Hết thời gian chờ ${event}`)), timeout);
      s.once(event, (payload: T) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });
  }

  it('phục vụ giao diện trình duyệt và file socket.io client', async () => {
    const page = await fetch(`${url}/`);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('Lô Tô');

    const script = await fetch(`${url}/js/app.js`);
    expect(script.status).toBe(200);

    const client = await fetch(`${url}/socket.io/socket.io.js`);
    expect(client.status).toBe(200);
  });

  it('chủ phòng tạo phòng, người chơi nhập mã PIN để vào và cả hai thấy nhau', async () => {
    const host = await connect();
    const guest = await connect();

    const hostReady = waitState(host);
    host.emit('room:create', { name: 'An' });
    const hostView = await hostReady;
    expect(hostView.code).toMatch(/^\d{6}$/);
    expect(hostView.isHost).toBe(true);

    const hostSeesGuest = waitState(host, (v) => v.players.length === 2);
    const guestReady = waitState(guest);
    guest.emit('room:join', { code: hostView.code, name: 'Bình' });
    const guestView = await guestReady;
    expect(guestView.isHost).toBe(false);
    expect(guestView.you).toBe('Bình');
    expect((await hostSeesGuest).players.map((p) => p.name)).toEqual(['An', 'Bình']);
  });

  it('mã PIN sai thì báo lỗi cho người chơi', async () => {
    const guest = await connect();
    const err = waitEvent<{ message: string }>(guest, 'room:error');
    guest.emit('room:join', { code: '000000', name: 'Cường' });
    expect((await err).message).toContain('Không tìm thấy phòng');
  });

  it('mã không đúng 6 chữ số bị từ chối bởi validation', async () => {
    const guest = await connect();
    const exc = waitEvent<unknown>(guest, 'exception');
    guest.emit('room:join', { code: '12', name: 'Dũng' });
    expect(await exc).toBeDefined();
  });

  it('chỉ chủ phòng bắt đầu được; khi bắt đầu, số quay được đẩy tới mọi người', async () => {
    const host = await connect();
    const guest = await connect();

    const hostCreated = waitState(host);
    host.emit('room:create', { name: 'An' });
    const { code } = await hostCreated;

    const guestJoined = waitState(guest);
    guest.emit('room:join', { code, name: 'Bình' });
    await guestJoined;

    const playing = waitState(guest, (v) => v.status === 'playing');
    const drawing = waitState(guest, (v) => v.history.length >= 2);
    host.emit('room:start');
    expect((await playing).status).toBe('playing');
    const later = await drawing;
    expect(later.history.length).toBeGreaterThanOrEqual(2);
  });

  it('đánh dấu số không hợp lệ bị từ chối bởi validation', async () => {
    const host = await connect();
    const created = waitState(host);
    host.emit('room:create', { name: 'An' });
    await created;

    const exc = waitEvent<unknown>(host, 'exception');
    host.emit('game:mark', { number: 91 });
    expect(await exc).toBeDefined();
  });

  it('người thoát mất kết nối thì cả phòng được cập nhật danh sách', async () => {
    const host = await connect();
    const guest = await connect();

    const created = waitState(host);
    host.emit('room:create', { name: 'An' });
    const { code } = await created;

    const joined = waitState(host, (v) => v.players.length === 2);
    guest.emit('room:join', { code, name: 'Bình' });
    await joined;

    const left = waitState(host, (v) => v.players.length === 1);
    guest.disconnect();
    expect((await left).players).toEqual([{ name: 'An', isHost: true }]);
  });
});
