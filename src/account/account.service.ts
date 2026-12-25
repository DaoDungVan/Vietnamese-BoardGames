import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import type { AccountProfile, LoginResult } from '../shared/account';
import { Account, ACCOUNT_STORE, AccountStore } from './account.store';
import { eventEnabled, eventOwnerEmail } from './config';
import { GOOGLE_VERIFIER, GoogleVerifier } from './google.verifier';

const SESSION_MS = 180 * 24 * 60 * 60 * 1000;
const NAME_MAX = 20;

const clean = (raw: string | undefined): string =>
  String(raw ?? '').trim().slice(0, NAME_MAX);

// Chỉ lưu mã băm: lộ cơ sở dữ liệu cũng không dùng lại được phiên đăng nhập.
const hash = (token: string): string => createHash('sha256').update(token).digest('hex');

const isOwner = (email: string | undefined): boolean =>
  Boolean(eventOwnerEmail()) && email?.toLowerCase() === eventOwnerEmail();

// Email chủ vẫn được lưu khi công tắc tắt, nên bật lại không phải đăng nhập lại.
const canOpenEvent = (email: string | undefined): boolean =>
  eventEnabled() && isOwner(email);

@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    @Inject(ACCOUNT_STORE) private readonly store: AccountStore | null,
    @Inject(GOOGLE_VERIFIER) private readonly google: GoogleVerifier,
  ) {}

  // preferredName: tên đang lưu trên máy, chỉ dùng khi tài khoản chưa có trên server.
  async login(credential: string, preferredName?: string): Promise<LoginResult> {
    const store = this.requireStore();
    const who = await this.google.verify(credential);
    if (!who) throw new UnauthorizedException('Không xác nhận được tài khoản Google');
    const token = randomBytes(32).toString('base64url');
    const account = await this.guard(async () => {
      const saved = await store.saveLogin({
        ...who,
        name: clean(preferredName) || clean(who.name),
        email: isOwner(who.email) ? who.email : undefined,
      });
      await store.createSession(hash(token), who.id, new Date(Date.now() + SESSION_MS));
      return saved;
    });
    return { token, ...this.profile(account) };
  }

  async me(token: string): Promise<AccountProfile> {
    return this.profile(await this.session(token));
  }

  async isEventOwner(token: string): Promise<boolean> {
    return canOpenEvent((await this.session(token)).email);
  }

  // Cho phần khác của server biết phiên này là của ai. Không trả email.
  async identify(token: string): Promise<{ id: string; name: string }> {
    const { id, name } = await this.session(token);
    return { id, name };
  }

  async rename(token: string, rawName: string): Promise<AccountProfile> {
    const name = clean(rawName);
    if (!name) throw new BadRequestException('Vui lòng nhập tên');
    const account = await this.session(token);
    await this.guard(() => this.requireStore().rename(account.id, name));
    return this.profile({ ...account, name });
  }

  async logout(token: string): Promise<void> {
    await this.guard(() => this.requireStore().deleteSession(hash(token)));
  }

  // Không gửi email ra ngoài, chỉ cho biết có phải chủ event.
  private profile({ name, picture, email }: Account): AccountProfile {
    return { name, picture, ...(canOpenEvent(email) ? { eventOwner: true } : {}) };
  }

  private async session(token: string): Promise<Account> {
    const store = this.requireStore();
    const account = await this.guard(() => store.findBySession(hash(token), new Date()));
    if (!account) throw new UnauthorizedException('Phiên đăng nhập đã hết hạn');
    return account;
  }

  private requireStore(): AccountStore {
    if (!this.store) {
      throw new NotFoundException('Máy chủ chưa bật đồng bộ tài khoản');
    }
    return this.store;
  }

  // Lỗi cơ sở dữ liệu: ghi log, trả thông báo chung, không lộ chi tiết kết nối.
  private async guard<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : String(error));
      throw new ServiceUnavailableException(
        'Chưa kết nối được cơ sở dữ liệu. Thử lại sau.',
      );
    }
  }
}
