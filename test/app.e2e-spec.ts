import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { io, Socket } from 'socket.io-client';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { DRAW_INTERVAL_MS } from '../src/game/room.service';
import type { RoomView } from '../src/shared/protocol';

describe('Phòng lô tô realtime (e2e)', () => {
  let app: NestExpressApplication;
  let url: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DRAW_INTERVAL_MS)
      .useValue(30)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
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

  it('Nest render trang chủ và phục vụ file tĩnh', async () => {
    const page = await fetch(`${url}/`);
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain('Tạo phòng mới');
    expect(html).not.toContain('Bạn được mời');

    expect((await fetch(`${url}/js/app.js`)).status).toBe(200);
    // Logo 美風 được nhúng từ partial; mọi file giao diện đều tải được.
    expect(html).toContain('aria-label="Mỹ Phong 美風"');
    const assets = ['/js/app.css', '/js/site.css', '/css/ghepmuoi.css', '/css/style.css', '/css/lobby.css', '/css/game.css', '/css/modes.css', '/css/account.css', '/favicon.svg', '/favicon.ico', '/apple-touch-icon.png'];
    for (const asset of assets) {
      expect((await fetch(`${url}${asset}`)).status).toBe(200);
    }
  });

  it('chỉ hiện đăng nhập Google khi server có Client ID', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    expect(await (await fetch(`${url}/`)).text()).not.toContain('account-box');

    process.env.GOOGLE_CLIENT_ID = 'test.apps.googleusercontent.com';
    const page = await (await fetch(`${url}/`)).text();
    delete process.env.GOOGLE_CLIENT_ID;
    expect(page).toContain('data-client-id="test.apps.googleusercontent.com"');
    // Ô nhập tên cho người không đăng nhập vẫn còn.
    expect(page).toContain('id="name"');
  });

  it('link mời hiện đúng phòng; link của phòng không tồn tại thì báo lỗi', async () => {
    const host = await connect();
    const created = waitState(host);
    host.emit('room:create', { name: 'An' });
    const { code } = await created;

    const invite = await (await fetch(`${url}/join/${code}`)).text();
    expect(invite).toContain('Bạn được mời vào phòng');
    expect(invite).toContain(`value="${code}"`);

    const dead = await (await fetch(`${url}/join/000000`)).text();
    expect(dead).toContain('Phòng không tồn tại hoặc đã đóng.');

    // Người cuối cùng bấm rời phòng thì link cũ hết hiệu lực.
    await new Promise((resolve) => host.emit('room:leave', {}, resolve));
    const expired = await (await fetch(`${url}/join/${code}`)).text();
    expect(expired).toContain('Phòng không tồn tại hoặc đã đóng.');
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

  it('chủ phòng tạm dừng thì số ngừng ra, quay tiếp thì ra lại', async () => {
    const host = await connect();
    const guest = await connect();

    const hostCreated = waitState(host);
    host.emit('room:create', { name: 'An' });
    const { code } = await hostCreated;
    const guestJoined = waitState(guest);
    guest.emit('room:join', { code, name: 'Bình' });
    await guestJoined;

    const drawing = waitState(guest, (v) => v.history.length >= 1);
    host.emit('room:start');
    await drawing;

    const refused = waitEvent<{ message: string }>(guest, 'room:error');
    guest.emit('room:pause', { paused: true });
    expect((await refused).message).toContain('chủ phòng');

    const paused = waitState(guest, (v) => v.paused);
    host.emit('room:pause', { paused: true });
    const { history } = await paused;
    let latest = history.length;
    const watch = (v: RoomView) => (latest = v.history.length);
    guest.on('room:state', watch);
    // Chờ lâu hơn nhiều nhịp quay của bản thử.
    await new Promise((resolve) => setTimeout(resolve, 600));
    guest.off('room:state', watch);
    expect(latest).toBe(history.length);

    const resumed = waitState(guest, (v) => v.history.length > history.length);
    host.emit('room:pause', { paused: false });
    expect((await resumed).paused).toBe(false);
  });

  it('chọn 1 tờ, chơi hết ván rồi chơi tiếp trong cùng phòng với tờ mới', async () => {
    const host = await connect();
    const guest = await connect();

    const created = waitState(host);
    host.emit('room:create', { name: 'An' });
    const { code } = await created;
    const joined = waitState(guest);
    guest.emit('room:join', { code, name: 'Bình' });
    const before = await joined;

    const single = waitState(guest, (v) => v.sheetCount === 1);
    host.emit('room:sheet-count', { count: 1 });
    await single;
    const invalid = waitEvent<unknown>(host, 'exception');
    host.emit('room:sheet-count', { count: 3 });
    await invalid;

    const chose = waitState(guest, (v) => v.chosen === 1);
    guest.emit('room:choose-sheet', { sheet: 1 });
    await chose;

    const finished = waitState(guest, (v) => v.status === 'finished', 12000);
    host.emit('room:start');
    expect((await finished).history).toHaveLength(90);

    const again = waitState(guest, (v) => v.status === 'waiting' && v.round === 2);
    host.emit('room:again');
    const next = await again;
    expect(next.code).toBe(code);
    expect(next.history).toEqual([]);
    expect(next.chosen).toBeNull();
    expect(next.sheets).not.toEqual(before.sheets);
  }, 20000);

  it('ảnh đại diện Google hiện cho cả phòng, địa chỉ lạ bị bỏ qua', async () => {
    const host = await connect();
    const guest = await connect();
    const avatar = 'https://lh3.googleusercontent.com/a/anh=s96-c';

    const created = waitState(host);
    host.emit('room:create', { name: 'An', avatar });
    const { code } = await created;
    const joined = waitState(guest);
    guest.emit('room:join', { code, name: 'Bình', avatar: 'https://example.com/x.png' });

    const players = (await joined).players;
    expect(players[0].avatar).toBe(avatar);
    expect(players[1]).not.toHaveProperty('avatar');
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

  it('bấm số được trả lời bằng ack; hỏi lại thì nhận trạng thái mới', async () => {
    const host = await connect();
    const created = waitState(host);
    host.emit('room:create', { name: 'An' });
    const { sheets } = await created;
    const n = sheets[0].rows.flat().find((value) => value !== null)!;
    const started = waitState(host, (v) => v.status === 'playing');
    host.emit('room:start');
    await started;

    expect(await host.emitWithAck('game:mark', { number: n })).toEqual({ marks: [n] });
    expect(await host.emitWithAck('game:mark', { number: n })).toEqual({ marks: [] });

    const again = waitState(host);
    expect(await host.emitWithAck('room:sync')).toEqual({ synced: true });
    expect((await again).status).toBe('playing');
  });

  it('một phòng nhận hơn 100 người cùng lúc, ai cũng có tờ dò', async () => {
    const host = await connect();
    const created = waitState(host);
    host.emit('room:create', { name: 'An' });
    const { code } = await created;

    const guests = await Promise.all(Array.from({ length: 120 }, () => connect()));
    const everyone = waitState(host, (v) => v.players.length === 121, 15000);
    const sheets = guests.map((guest, i) => {
      const joined = waitState(guest, () => true, 15000);
      guest.emit('room:join', { code, name: 'Khách ' + i });
      return joined;
    });
    expect((await everyone).players).toHaveLength(121);
    for (const view of await Promise.all(sheets)) {
      expect(view.sheets).toHaveLength(2);
    }
    guests.forEach((guest) => guest.disconnect());
  }, 30000);

  it('đang chơi mà mất kết nối: người mới không vào được, người cũ vào lại đúng tờ', async () => {
    const host = await connect();
    const guest = await connect();

    const created = waitState(host);
    host.emit('room:create', { name: 'An' });
    const { code } = await created;

    const joined = waitState(guest);
    guest.emit('room:join', { code, name: 'Bình' });
    const before = await joined;

    const drawing = waitState(guest, (v) => v.history.length >= 1);
    host.emit('room:start');
    await drawing;

    const offline = waitState(host, (v) => v.players[1]?.online === false);
    guest.disconnect();
    expect((await offline).players).toHaveLength(2);

    // Trang mời báo ván đã bắt đầu, người lạ bị từ chối.
    const page = await (await fetch(`${url}/join/${code}`)).text();
    expect(page).toContain('Ván đã bắt đầu');
    const stranger = await connect();
    const refused = waitEvent<{ message: string }>(stranger, 'room:error');
    stranger.emit('room:join', { code, name: 'Dũng' });
    expect((await refused).message).toContain('Ván đã bắt đầu');

    const wrong = waitEvent<{ message: string }>(stranger, 'room:resume-failed');
    stranger.emit('room:resume', {
      code,
      token: '00000000-0000-4000-8000-000000000000',
    });
    expect((await wrong).message).toContain('không còn chỗ');

    const back = await connect();
    const resumed = waitState(back);
    back.emit('room:resume', { code, token: before.token });
    const after = await resumed;
    expect(after.you).toBe('Bình');
    expect(after.sheets).toEqual(before.sheets);

    // Mở cùng chỗ ở kết nối khác thì kết nối cũ được báo.
    const second = await connect();
    const replaced = waitEvent<unknown>(back, 'room:replaced');
    second.emit('room:resume', { code, token: before.token });
    await replaced;
  });
});
