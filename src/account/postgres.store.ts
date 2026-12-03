// Lưu tài khoản vào Postgres.
import type { Pool } from 'pg';
import type { Account, AccountStore } from './account.store';

type Database = Pick<Pool, 'query'>;

interface AccountRow {
  google_id: string;
  name: string;
  picture: string | null;
  email: string | null;
}

const toAccount = (row: AccountRow): Account => ({
  id: row.google_id,
  name: row.name,
  picture: row.picture ?? undefined,
  email: row.email ?? undefined,
});

export class PostgresAccountStore implements AccountStore {
  private ready: Promise<void> | null = null;

  constructor(private readonly db: Database) {}

  async saveLogin(account: Account): Promise<Account> {
    const rows = await this.query(
      `INSERT INTO loto_accounts (google_id, name, picture, email)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (google_id)
       DO UPDATE SET picture = EXCLUDED.picture, email = EXCLUDED.email
       RETURNING google_id, name, picture, email`,
      [account.id, account.name, account.picture ?? null, account.email ?? null],
    );
    return toAccount(rows[0]);
  }

  async rename(id: string, name: string): Promise<void> {
    await this.query('UPDATE loto_accounts SET name = $2 WHERE google_id = $1', [
      id,
      name,
    ]);
  }

  async createSession(tokenHash: string, id: string, expiresAt: Date): Promise<void> {
    // Tiện dịp dọn các phiên đã hết hạn.
    await this.query('DELETE FROM loto_sessions WHERE expires_at < $1', [new Date()]);
    await this.query(
      'INSERT INTO loto_sessions (token_hash, google_id, expires_at) VALUES ($1, $2, $3)',
      [tokenHash, id, expiresAt],
    );
  }

  async findBySession(tokenHash: string, now: Date): Promise<Account | null> {
    const rows = await this.query(
      `SELECT a.google_id, a.name, a.picture, a.email
       FROM loto_sessions s JOIN loto_accounts a ON a.google_id = s.google_id
       WHERE s.token_hash = $1 AND s.expires_at > $2`,
      [tokenHash, now],
    );
    return rows.length ? toAccount(rows[0]) : null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.query('DELETE FROM loto_sessions WHERE token_hash = $1', [tokenHash]);
  }

  private async query(sql: string, params: unknown[]): Promise<AccountRow[]> {
    await this.prepare();
    const result = await this.db.query<AccountRow>(sql, params);
    return result.rows;
  }

  // Tạo bảng ở lần dùng đầu; lỗi thì lần sau thử lại, phần chơi game không bị ảnh hưởng.
  private prepare(): Promise<void> {
    this.ready ??= this.createTables().catch((error: unknown) => {
      this.ready = null;
      throw error;
    });
    return this.ready;
  }

  private async createTables(): Promise<void> {
    await this.db.query(
      `CREATE TABLE IF NOT EXISTS loto_accounts (
         google_id TEXT PRIMARY KEY,
         name TEXT NOT NULL,
         picture TEXT
       )`,
    );
    // Bảng tạo từ bản trước chưa có cột email.
    await this.db.query('ALTER TABLE loto_accounts ADD COLUMN IF NOT EXISTS email TEXT');
    await this.db.query(
      `CREATE TABLE IF NOT EXISTS loto_sessions (
         token_hash TEXT PRIMARY KEY,
         google_id TEXT NOT NULL REFERENCES loto_accounts (google_id),
         expires_at TIMESTAMPTZ NOT NULL
       )`,
    );
  }
}
