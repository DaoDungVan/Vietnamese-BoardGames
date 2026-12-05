import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { io, Socket } from 'socket.io-client';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import type { BauCuaView, GmView, XiDachView } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';

describe('Bầu Cua và Xì Dách (e2e)', () => {
  let app: NestExpressApplication;
  let url: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    url = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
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

  function next<T = RoomView>(
    s: Socket,
    event = 'room:state',
    pred: (v: T) => boolean = () => true,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const handler = (value: T) => {
        if (!pred(value)) return;
        clearTimeout(timer);
        s.off(event, handler);
        resolve(value);
      };
      const timer = setTimeout(() => reject(new Error(`Hết thời gian chờ ${event}`)), 3000);
      s.on(event, handler);
    });
  }

  // Gửi một sự kiện rồi đợi người nhận thấy trạng thái thỏa điều kiện.
  async function step(
    from: Socket,
    event: string,
    payload: unknown,
    watch: Socket,
    pred: (v: RoomView) => boolean,
  ): Promise<RoomView> {
    const seen = next<RoomView>(watch, 'room:state', pred);
    from.emit(event, payload);
    return seen;
  }

  async function room(game: string) {
    const cai = await connect();
    const guest = await connect();
    const created = next(cai);
    cai.emit('room:create', { name: 'An', game });
    const { code, token } = await created;
    const joined = next(guest);
    guest.emit('room:join', { code, name: 'Bình' });
    await joined;
    await step(cai, 'cai:claim', undefined, guest, (v) => v.table?.cai.name === 'An');
    return { cai, guest, code, token };
  }

  const bc = (v: RoomView) => v.table!.round as BauCuaView;
  const xd = (v: RoomView) => v.table!.round as XiDachView;

  it('ghép mười: cái chia, bỏ lá mở màn, tới lượt khách; lá sai bị từ chối', async () => {
    const { cai, guest } = await room('ghepmuoi');
    const gm = (v: RoomView) => v.table!.round as GmView;
    // Bài ngẫu nhiên thật: cái hiếm khi đủ 4 cặp ngay lúc chia, khi đó không còn lượt.
    const mine = await step(cai, 'gm:deal', undefined, guest, (v) => gm(v).phase !== 'waiting');
    if (gm(mine).phase === 'done') return;
    expect(gm(mine).hand).toHaveLength(7);
    expect(gm(mine).seats.map((s) => s.count)).toEqual([8, 7]);

    const bad = next<{ message: string }>(cai, 'exception');
    cai.emit('gm:discard', { rank: 14, suit: 0 });
    await bad;

    const host = next<RoomView>(cai);
    cai.emit('room:sync');
    const seen = await host;
    const card = gm(seen).hand[7];
    const after = await step(
      cai,
      'gm:discard',
      card,
      guest,
      (v) => gm(v).table.length === 1 || gm(v).phase === 'done',
    );
    // Cũng hiếm: khách đã 3 cặp và giành đúng lá vừa bỏ.
    if (gm(after).phase === 'done') return expect(gm(after).last?.action).toBe('claim');
    expect(gm(after).table[0]).toEqual(card);
    expect(gm(after).yourTurn).toBe(true);
  });

  it('trang chủ cho chọn trò, link mời ghi tên trò', async () => {
    const home = await (await fetch(url)).text();
    expect(home).toContain('Mỹ Phong Quán');
    expect(home).toContain('value="xidach"');
    expect(home).toContain('value="ghepmuoi"');
    const { code } = await room('baucua');
    const invite = await (await fetch(`${url}/join/${code}`)).text();
    expect(invite).toContain('Bạn được mời vào phòng Bầu Cua');
  });

  it('bầu cua: đặt, lắc, mở; payload sai bị từ chối', async () => {
    const { cai, guest } = await room('baucua');
    const bad = next<{ message: string }>(guest, 'exception');
    guest.emit('bc:bet', { face: 'rong', amount: 5 });
    await bad;
    await step(guest, 'bc:bet', { face: 'cua', amount: 5 }, cai, (v) => bc(v).players.length === 1);
    await step(guest, 'bc:ready', { ready: true }, cai, (v) => bc(v).waiting.length === 0);
    const shaken = await step(cai, 'bc:shake', undefined, guest, (v) => bc(v).phase === 'shaken');
    expect(bc(shaken).dice).toBeNull();
    const opened = await step(cai, 'bc:open', undefined, guest, (v) => bc(v).phase === 'opened');
    expect(bc(opened).dice).toHaveLength(3);
    expect(opened.table!.board).toHaveLength(2);
    expect(opened.table!.history).toHaveLength(1);
  });

  it('xì dách: chia bài kín, kinh bài, chơi tới hết ván', async () => {
    const { cai, guest, code, token } = await room('xidach');
    await step(guest, 'xd:bet', { amount: 10 }, cai, (v) => xd(v).seats.length === 1);
    await step(cai, 'xd:shuffle', undefined, guest, (v) => xd(v).youCut);
    let view = await step(guest, 'xd:cut', { at: 37 }, guest, (v) => xd(v).phase !== 'cutting');
    expect(xd(view).hands[0].cards).toHaveLength(2);
    if (xd(view).phase === 'playing') {
      expect(xd(view).dealer.cards).toBeNull();
    }
    // Rút đến khi đủ tuổi rồi dằn.
    while (xd(view).phase === 'playing') {
      const cards = xd(view).hands[0].cards.length;
      view = xd(view).canStand
        ? await step(guest, 'xd:stand', undefined, guest, (v) => xd(v).phase !== 'playing')
        : await step(guest, 'xd:draw', undefined, guest, (v) => xd(v).hands[0].cards.length > cards);
    }
    // Cái rút đến khi đủ 15 rồi xét hết.
    if (xd(view).phase === 'dealer') {
      // Vào lại chính chỗ đang ngồi để lấy trạng thái mới nhất của cái.
      let mine = await step(cai, 'room:resume', { code, token }, cai, () => true);
      while (!xd(mine).canCheck) {
        const cards = xd(mine).hands[0].cards.length;
        mine = await step(cai, 'xd:draw', undefined, cai, (v) => xd(v).hands[0].cards.length > cards);
      }
      view = await step(cai, 'xd:check', {}, guest, (v) => xd(v).phase === 'done');
    }
    // Hết ván bài cái vẫn úp cho tới khi cái khoe (cái có xì dách thì đã lật sẵn).
    if (!xd(view).dealer.shown) {
      expect(xd(view).dealer.cards).toBeNull();
      view = await step(cai, 'xd:show', undefined, guest, (v) => xd(v).dealer.shown);
    }
    expect(xd(view).dealer.cards!.length).toBeGreaterThanOrEqual(2);
    const nets = view.table!.board.map((r) => r.net);
    expect(nets.reduce((a, b) => a + b, 0)).toBe(0);
  });
});
