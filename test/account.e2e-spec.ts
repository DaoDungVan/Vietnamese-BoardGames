import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import {
  ACCOUNT_STORE,
  AccountStore,
  MemoryAccountStore,
} from '../src/account/account.store';
import { GOOGLE_VERIFIER, LibraryGoogleVerifier } from '../src/account/google.verifier';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

// Google giả: chỉ chấp nhận "hop-le:<mã tài khoản>".
const fakeGoogle = {
  async verify(credential: string) {
    const [kind, id] = credential.split(':');
    return kind === 'hop-le' ? { id, name: 'Tên Google' } : null;
  },
};

async function start(store: AccountStore | null, google: unknown = fakeGoogle) {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ACCOUNT_STORE)
    .useValue(store)
    .overrideProvider(GOOGLE_VERIFIER)
    .useValue(google)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const port = (app.getHttpServer().address() as { port: number }).port;
  return { app, url: `http://127.0.0.1:${port}/api/account` };
}

function request(url: string, method: string, token?: string, body?: object) {
  return fetch(url, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

describe('API tài khoản (e2e)', () => {
  let app: NestExpressApplication;
  let url: string;

  beforeAll(async () => {
    ({ app, url } = await start(new MemoryAccountStore()));
  });
  afterAll(() => app.close());

  const login = async (credential: string, name?: string) => {
    const response = await request(`${url}/login`, 'POST', undefined, {
      credential,
      name,
    });
    expect(response.status).toBe(200);
    return (await response.json()) as { token: string; name: string };
  };

  it('đổi tên ở máy tính thì điện thoại thấy tên mới', async () => {
    const computer = await login('hop-le:u1');
    const phone = await login('hop-le:u1', 'Tên cũ ở ĐT');
    expect(phone.token).not.toBe(computer.token);

    const renamed = await request(`${url}/name`, 'PUT', computer.token, {
      name: '  Chú Tư  ',
    });
    expect(renamed.status).toBe(200);

    const seen = await request(`${url}/me`, 'GET', phone.token);
    expect(await seen.json()).toEqual({ name: 'Chú Tư' });
    // Đăng nhập lại ở máy thứ ba cũng lấy tên đã lưu.
    expect((await login('hop-le:u1', 'Khác')).name).toBe('Chú Tư');
  });

  it('tài khoản mới giữ tên đang dùng trên máy', async () => {
    expect((await login('hop-le:u2', 'Cô Ba')).name).toBe('Cô Ba');
  });

  it('token Google giả bị từ chối', async () => {
    const response = await request(`${url}/login`, 'POST', undefined, {
      credential: 'gia:u1',
    });
    expect(response.status).toBe(401);
  });

  it('không có phiên hoặc phiên bịa thì không đọc, không đổi được tên', async () => {
    expect((await request(`${url}/me`, 'GET')).status).toBe(401);
    const forged = 'a'.repeat(43);
    expect((await request(`${url}/me`, 'GET', forged)).status).toBe(401);
    const rename = await request(`${url}/name`, 'PUT', forged, { name: 'Kẻ lạ' });
    expect(rename.status).toBe(401);
  });

  it('tên trống hoặc quá dài bị từ chối', async () => {
    const { token } = await login('hop-le:u3');
    for (const name of ['', '   ', 'x'.repeat(21)]) {
      expect((await request(`${url}/name`, 'PUT', token, { name })).status).toBe(400);
    }
  });

  it('đăng xuất thì phiên đó hết dùng được', async () => {
    const { token } = await login('hop-le:u4');
    expect((await request(`${url}/logout`, 'POST', token)).status).toBe(204);
    expect((await request(`${url}/me`, 'GET', token)).status).toBe(401);
  });
});

describe('API tài khoản khi chưa cấu hình hoặc lỗi (e2e)', () => {
  it('chưa có cơ sở dữ liệu thì API báo chưa bật', async () => {
    const { app, url } = await start(null);
    const response = await request(`${url}/me`, 'GET', 'a'.repeat(43));
    expect(response.status).toBe(404);
    await app.close();
  });

  it('cơ sở dữ liệu lỗi thì báo thử lại, không lộ chi tiết kết nối', async () => {
    const broken = new MemoryAccountStore();
    broken.findBySession = async () => {
      throw new Error('password authentication failed for user "secret"');
    };
    const { app, url } = await start(broken);
    const response = await request(`${url}/me`, 'GET', 'a'.repeat(43));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('secret');
    await app.close();
  });

  it('bộ kiểm tra Google thật từ chối token bịa', async () => {
    const verifier = new LibraryGoogleVerifier('test.apps.googleusercontent.com');
    expect(await verifier.verify('khong.phai.token')).toBeNull();
  });
});
