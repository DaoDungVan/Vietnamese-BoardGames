// Phòng đông: lượt gửi được gom lại (room.broadcast.ts) nhưng không ai bị thiếu.
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { io, Socket } from 'socket.io-client';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import type { BauCuaView } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';

const CROWD = 60;

function bauCua(view: RoomView | null): BauCuaView {
  return view!.table!.round as BauCuaView;
}

interface Client {
  socket: Socket;
  view: RoomView | null;
}

describe('Phòng đông người (e2e)', () => {
  let app: NestExpressApplication;
  let url: string;
  const clients: Client[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    url = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  });

  afterAll(async () => {
    // Rời hẳn trước khi ngắt, không thì hẹn giờ xóa phòng 5 phút giữ Jest lại.
    for (const { socket } of clients) {
      await new Promise((resolve) => socket.emit('room:leave', {}, resolve));
      socket.disconnect();
    }
    await app.close();
  });

  function connect(): Promise<Client> {
    return new Promise((resolve, reject) => {
      const socket = io(url, { transports: ['websocket'], forceNew: true });
      const client: Client = { socket, view: null };
      clients.push(client);
      socket.on('room:state', (view: RoomView) => (client.view = view));
      socket.on('connect', () => resolve(client));
      socket.on('connect_error', reject);
    });
  }

  async function until(test: () => boolean, timeout = 5000): Promise<void> {
    const end = Date.now() + timeout;
    while (!test()) {
      if (Date.now() > end) throw new Error('Hết thời gian chờ');
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }

  it('mọi người đều nhận đủ danh sách, người vừa bấm thấy ngay', async () => {
    const host = await connect();
    host.socket.emit('room:create', { name: 'Chủ', game: 'baucua' });
    await until(() => host.view !== null);
    const { code } = host.view!;

    for (let i = 1; i < CROWD; i++) {
      const guest = await connect();
      guest.socket.emit('room:join', { code, name: `Khách ${i}` });
    }
    await until(() => clients.every((c) => c.view?.players.length === CROWD));

    host.socket.emit('cai:claim');
    await until(() => clients.every((c) => c.view!.table!.cai.name === 'Chủ'));

    // Phòng vừa gửi xong nên các thay đổi sau bị gom; riêng người bấm nhận liền.
    const [, first, second] = clients;
    first.socket.emit('bc:bet', { face: 'cua', amount: 5 });
    second.socket.emit('bc:bet', { face: 'ca', amount: 2 });
    await until(() => bauCua(second.view).mine.ca === 2, 200);
    await until(() => clients.every((c) => bauCua(c.view).players.length === 2));
  });
});
