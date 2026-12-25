import {
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AccountService } from '../account/account.service';
import type { CallLine } from '../shared/calls';
import type { CallDto } from './calls.dto';
import { Call, CALL_STORE, CallStore } from './calls.store';

// Chặn một tài khoản đổ rác đầy danh sách.
export const CALLS_PER_ACCOUNT = 100;

const line = ({ id, number, text, author, ownerId }: Call, viewer?: string): CallLine => ({
  id,
  number,
  text,
  author,
  // Không gửi mã tài khoản ra ngoài, chỉ cho biết có phải của mình.
  mine: ownerId === viewer,
});

@Injectable()
export class CallsService {
  private readonly logger = new Logger(CallsService.name);

  constructor(
    @Inject(CALL_STORE) private readonly store: CallStore | null,
    private readonly accounts: AccountService,
  ) {}

  async list(token?: string): Promise<CallLine[]> {
    const store = this.requireStore();
    const viewer = await this.viewer(token);
    const calls = await this.guard(() => store.list());
    return calls.map((call) => line(call, viewer));
  }

  async get(id: number, token?: string): Promise<CallLine> {
    return line(await this.existing(id), await this.viewer(token));
  }

  async create(token: string, { number, text }: CallDto): Promise<CallLine> {
    const store = this.requireStore();
    const who = await this.accounts.identify(token);
    const total = await this.guard(() => store.countByOwner(who.id));
    if (total >= CALLS_PER_ACCOUNT) {
      throw new ForbiddenException('Mỗi người chỉ thêm được tối đa 100 câu');
    }
    const call = await this.guard(() =>
      store.create(who.id, { number, text, author: who.name }),
    );
    return line(call, who.id);
  }

  async update(token: string, id: number, { number, text }: CallDto): Promise<CallLine> {
    const who = await this.accounts.identify(token);
    await this.owned(id, who.id);
    const call = await this.guard(() =>
      this.requireStore().update(id, { number, text, author: who.name }),
    );
    if (!call) throw new NotFoundException('Không tìm thấy câu rao');
    return line(call, who.id);
  }

  async remove(token: string, id: number): Promise<void> {
    const who = await this.accounts.identify(token);
    await this.owned(id, who.id);
    await this.guard(() => this.requireStore().remove(id));
  }

  // Xem thì không cần đăng nhập: phiên hỏng hay hết hạn vẫn xem được như khách.
  private async viewer(token?: string): Promise<string | undefined> {
    if (!token) return undefined;
    try {
      return (await this.accounts.identify(token)).id;
    } catch (error) {
      if (error instanceof HttpException) return undefined;
      throw error;
    }
  }

  private async existing(id: number): Promise<Call> {
    const store = this.requireStore();
    const call = await this.guard(() => store.find(id));
    if (!call) throw new NotFoundException('Không tìm thấy câu rao');
    return call;
  }

  private async owned(id: number, accountId: string): Promise<void> {
    if ((await this.existing(id)).ownerId !== accountId) {
      throw new ForbiddenException('Chỉ người thêm câu này mới được sửa hoặc xóa');
    }
  }

  private requireStore(): CallStore {
    if (!this.store) throw new NotFoundException('Máy chủ chưa bật câu rao');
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
