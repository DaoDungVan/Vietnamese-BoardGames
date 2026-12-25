import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ACCOUNT_STORE, MemoryAccountStore } from '../src/account/account.store';
import { GOOGLE_VERIFIER } from '../src/account/google.verifier';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { CALL_STORE, CallStore, MemoryCallStore } from '../src/calls/calls.store';
import type { CallLine } from '../src/shared/calls';

// Google giả: chỉ chấp nhận "hop-le:<mã tài khoản>".
const fakeGoogle = {
  async verify(credential: string) {
    const [kind, id] = credential.split(':');
    return kind === 'hop-le' ? { id, name: `Người ${id}` } : null;
  },
};

async function start(calls: CallStore | null) {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ACCOUNT_STORE)
    .useValue(new MemoryAccountStore())
    .overrideProvider(GOOGLE_VERIFIER)
    .useValue(fakeGoogle)
    .overrideProvider(CALL_STORE)
    .useValue(calls)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const port = (app.getHttpServer().address() as { port: number }).port;
  return { app, base: `http://127.0.0.1:${port}` };
}

describe('API câu rao số (e2e)', () => {
  let app: NestExpressApplication;
  let base: string;

  beforeEach(async () => {
    ({ app, base } = await start(new MemoryCallStore()));
  });
  afterEach(() => app.close());

  function request(method: string, path: string, token?: string, body?: object) {
    return fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async function login(id: string): Promise<string> {
    const response = await request('POST', '/api/account/login', undefined, {
      credential: `hop-le:${id}`,
    });
    return ((await response.json()) as { token: string }).token;
  }

  async function add(token: string, number = 15, text = 'Trăng tròn soi bóng') {
    const response = await request('POST', '/api/calls', token, { number, text });
    expect(response.status).toBe(201);
    return (await response.json()) as CallLine;
  }

  it('thêm, xem danh sách, xem một câu, sửa rồi xóa', async () => {
    const token = await login('u1');
    const made = await add(token, 15, '  Trăng tròn soi bóng  ');
    expect(made).toEqual({
      id: made.id,
      number: 15,
      text: 'Trăng tròn soi bóng',
      author: 'Người u1',
      mine: true,
    });

    const listed = (await (await request('GET', '/api/calls')).json()) as CallLine[];
    expect(listed).toEqual([{ ...made, mine: false }]);
    const one = await request('GET', `/api/calls/${made.id}`, token);
    expect(await one.json()).toEqual(made);

    const changed = await request('PUT', `/api/calls/${made.id}`, token, {
      number: 16,
      text: 'Câu mới',
    });
    expect(changed.status).toBe(200);
    expect(await changed.json()).toMatchObject({ number: 16, text: 'Câu mới' });

    expect((await request('DELETE', `/api/calls/${made.id}`, token)).status).toBe(204);
    expect((await request('GET', `/api/calls/${made.id}`)).status).toBe(404);
  });

  it('chưa đăng nhập thì không thêm, sửa, xóa được', async () => {
    const made = await add(await login('u1'));
    const body = { number: 1, text: 'lạ' };
    expect((await request('POST', '/api/calls', undefined, body)).status).toBe(401);
    expect((await request('PUT', `/api/calls/${made.id}`, undefined, body)).status).toBe(401);
    expect((await request('DELETE', `/api/calls/${made.id}`)).status).toBe(401);
    expect((await request('POST', '/api/calls', 'a'.repeat(43), body)).status).toBe(401);
    // Phiên hỏng vẫn xem được như khách.
    expect((await request('GET', '/api/calls', 'a'.repeat(43))).status).toBe(200);
  });

  it('người khác không sửa, không xóa được câu của mình', async () => {
    const made = await add(await login('u1'));
    const other = await login('u2');
    const body = { number: 1, text: 'phá' };
    expect((await request('PUT', `/api/calls/${made.id}`, other, body)).status).toBe(403);
    expect((await request('DELETE', `/api/calls/${made.id}`, other)).status).toBe(403);
    const still = await request('GET', `/api/calls/${made.id}`);
    expect(await still.json()).toMatchObject({ text: 'Trăng tròn soi bóng' });
  });

  it('số hoặc câu không hợp lệ bị từ chối', async () => {
    const token = await login('u1');
    const bad = [
      { number: 0, text: 'a' },
      { number: 91, text: 'a' },
      { number: 1.5, text: 'a' },
      { number: '15', text: 'a' },
      { number: 1, text: '   ' },
      { number: 1, text: 'x'.repeat(201) },
      { number: 1 },
    ];
    for (const body of bad) {
      expect((await request('POST', '/api/calls', token, body)).status).toBe(400);
    }
  });

  it('mã câu bịa thì báo không tìm thấy', async () => {
    for (const id of ['abc', '0', '999999999999', '12345']) {
      expect((await request('GET', `/api/calls/${id}`)).status).toBe(404);
    }
  });

  it('/api/health trả trạng thái', async () => {
    const response = await request('GET', '/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('trang câu rao mở được', async () => {
    const response = await request('GET', '/cau-rao');
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('id="call-form"');
  });
});

describe('câu rao khi chưa cấu hình hoặc lỗi (e2e)', () => {
  it('chưa có cơ sở dữ liệu thì API báo chưa bật', async () => {
    const { app, base } = await start(null);
    expect((await fetch(`${base}/api/calls`)).status).toBe(404);
    await app.close();
  });

  it('cơ sở dữ liệu lỗi thì báo thử lại, không lộ chi tiết kết nối', async () => {
    const broken = new MemoryCallStore();
    broken.list = async () => {
      throw new Error('password authentication failed for user "secret"');
    };
    const { app, base } = await start(broken);
    const response = await fetch(`${base}/api/calls`);
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('secret');
    await app.close();
  });
});
