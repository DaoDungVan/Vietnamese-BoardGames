import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { io, Socket } from 'socket.io-client';
import { ACCOUNT_STORE, MemoryAccountStore } from '../src/account/account.store';
import { GOOGLE_VERIFIER } from '../src/account/google.verifier';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { DRAW_INTERVAL_MS } from '../src/game/room.service';
import { EVENT_CODE } from '../src/shared/event';
import type { RoomView } from '../src/shared/protocol';

const OWNER = 'chu@example.com';

// Google giả: "<mã tài khoản>:<email>".
const fakeGoogle = {
  async verify(credential: string) {
    const [id, email] = credential.split(':');
    return { id, name: id, email };
  },
};

describe('Event đặc biệt (e2e)', () => {
  let app: NestExpressApplication;
  let url: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    process.env.EVENT_OWNER_EMAIL = OWNER;
    process.env.EVENT_ENABLED = 'on';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DRAW_INTERVAL_MS)
      .useValue(10)
      .overrideProvider(ACCOUNT_STORE)
      .useValue(new MemoryAccountStore())
      .overrideProvider(GOOGLE_VERIFIER)
      .useValue(fakeGoogle)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    url = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  });

  afterAll(async () => {
    delete process.env.EVENT_OWNER_EMAIL;
    delete process.env.EVENT_ENABLED;
    sockets.forEach((s) => s.disconnect());
    await app.close();
  });

  async function login(credential: string) {
    const response = await fetch(`${url}/api/account/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential }),
    });
    return (await response.json()) as { token: string; eventOwner?: boolean };
  }

  function connect(): Promise<Socket> {
    return new Promise((resolve, reject) => {
      const s = io(url, { transports: ['websocket'], forceNew: true });
      sockets.push(s);
      s.on('connect', () => resolve(s));
      s.on('connect_error', reject);
    });
  }

  function next<T>(s: Socket, event: string, pred: (v: T) => boolean = () => true) {
    return new Promise<T>((resolve, reject) => {
      const handler = (value: T) => {
        if (!pred(value)) return;
        clearTimeout(timer);
        s.off(event, handler);
        resolve(value);
      };
      const timer = setTimeout(() => reject(new Error(`Hết thời gian chờ ${event}`)), 8000);
      s.on(event, handler);
    });
  }

  it('công tắc tắt thì chủ cũng không mở được; bật lại không cần đăng nhập lại', async () => {
    delete process.env.EVENT_ENABLED;
    const owner = await login(`u1:${OWNER}`);
    expect(owner.eventOwner).toBeUndefined();

    const host = await connect();
    const refused = next<{ message: string }>(host, 'room:error');
    host.emit('event:open', { name: 'Chủ', session: owner.token });
    expect((await refused).message).toContain('không mở được');

    process.env.EVENT_ENABLED = 'on';
    const opened = next<RoomView>(host, 'room:state');
    host.emit('event:open', { name: 'Chủ', session: owner.token });
    expect((await opened).code).toBe(EVENT_CODE);
    const closed = next(host, 'room:closed');
    host.emit('event:close');
    await closed;
  });

  it('chỉ chủ mở được; người chơi vào bằng chữ CHAGEE và chơi tới người cuối', async () => {
    const owner = await login(`u1:${OWNER}`);
    const other = await login('u2:khac@example.com');
    expect(owner.eventOwner).toBe(true);
    expect(other.eventOwner).toBeUndefined();

    const guest = await connect();
    const refused = next<{ message: string }>(guest, 'room:error');
    guest.emit('event:open', { name: 'Lạ', session: other.token });
    expect((await refused).message).toContain('không mở được');
    const forged = next<{ message: string }>(guest, 'room:error');
    guest.emit('event:open', { name: 'Lạ', session: 'a'.repeat(43) });
    await forged;

    const host = await connect();
    const opened = next<RoomView>(host, 'room:state');
    host.emit('event:open', { name: 'Chủ', session: owner.token });
    expect((await opened).code).toBe(EVENT_CODE);

    const page = await (await fetch(`${url}/join/${EVENT_CODE}`)).text();
    expect(page).toContain(`value="${EVENT_CODE}"`);

    const joined = next<RoomView>(guest, 'room:state');
    guest.emit('room:join', { code: EVENT_CODE, name: 'Khách' });
    expect((await joined).event).toMatchObject({ mode: 'single', alive: 2 });

    // Ván hòa thì chủ cho chơi tiếp, đến khi có người được uống free.
    const replay = (v: RoomView) => {
      if (v.status !== 'finished' || v.event!.champion) return;
      host.emit('room:again');
      host.emit('room:start');
    };
    host.on('room:state', replay);
    const done = next<RoomView>(guest, 'room:state', (v) => Boolean(v.event?.champion));
    host.emit('room:start');
    const end = await done;
    expect(end.players.filter((p) => p.out)).toHaveLength(1);
    host.off('room:state', replay);

    const denied = next<{ message: string }>(guest, 'room:error');
    guest.emit('event:close');
    await denied;
    const closed = next(guest, 'room:closed');
    host.emit('event:close');
    await closed;
    const gone = next<{ message: string }>(guest, 'room:error');
    guest.emit('room:join', { code: EVENT_CODE, name: 'Khách' });
    expect((await gone).message).toContain('Không tìm thấy');
  });
});
