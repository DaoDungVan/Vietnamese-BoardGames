// Nơi lưu tài khoản và phiên đăng nhập.

export interface Account {
  id: string;
  name: string;
  picture?: string;
  // Chỉ lưu cho tài khoản chủ event; người khác không lưu email.
  email?: string;
}

export interface AccountStore {
  // Tài khoản mới thì lưu tên được đưa vào; đã có thì giữ tên cũ, chỉ cập nhật ảnh.
  saveLogin(account: Account): Promise<Account>;
  rename(id: string, name: string): Promise<void>;
  createSession(tokenHash: string, id: string, expiresAt: Date): Promise<void>;
  findBySession(tokenHash: string, now: Date): Promise<Account | null>;
  deleteSession(tokenHash: string): Promise<void>;
}

export const ACCOUNT_STORE = Symbol('ACCOUNT_STORE');

// Bản lưu trong bộ nhớ, dùng cho test.
export class MemoryAccountStore implements AccountStore {
  private readonly accounts = new Map<string, Account>();
  private readonly sessions = new Map<string, { id: string; expiresAt: Date }>();

  async saveLogin(account: Account): Promise<Account> {
    const existing = this.accounts.get(account.id);
    const saved = existing
      ? { ...existing, picture: account.picture, email: account.email }
      : { ...account };
    this.accounts.set(account.id, saved);
    return { ...saved };
  }

  async rename(id: string, name: string): Promise<void> {
    const account = this.accounts.get(id);
    if (account) account.name = name;
  }

  async createSession(tokenHash: string, id: string, expiresAt: Date): Promise<void> {
    this.sessions.set(tokenHash, { id, expiresAt });
  }

  async findBySession(tokenHash: string, now: Date): Promise<Account | null> {
    const session = this.sessions.get(tokenHash);
    if (!session || session.expiresAt <= now) return null;
    const account = this.accounts.get(session.id);
    return account ? { ...account } : null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }
}
