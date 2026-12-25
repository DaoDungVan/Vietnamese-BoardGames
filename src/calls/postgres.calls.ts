// Lưu câu rao số vào Postgres.
import type { Pool } from 'pg';
import type { Call, CallDraft, CallStore } from './calls.store';

type Database = Pick<Pool, 'query'>;

interface CallRow {
  id: number;
  number: number;
  body: string;
  author: string;
  owner_id: string;
}

const COLUMNS = 'id, number, body, author, owner_id';

const toCall = (row: CallRow): Call => ({
  id: row.id,
  number: row.number,
  text: row.body,
  author: row.author,
  ownerId: row.owner_id,
});

export class PostgresCallStore implements CallStore {
  private ready: Promise<void> | null = null;

  constructor(private readonly db: Database) {}

  async list(): Promise<Call[]> {
    const rows = await this.query<CallRow>(
      `SELECT ${COLUMNS} FROM loto_calls ORDER BY number, id`,
    );
    return rows.map(toCall);
  }

  async find(id: number): Promise<Call | null> {
    const rows = await this.query<CallRow>(
      `SELECT ${COLUMNS} FROM loto_calls WHERE id = $1`,
      [id],
    );
    return rows.length ? toCall(rows[0]) : null;
  }

  async countByOwner(ownerId: string): Promise<number> {
    const rows = await this.query<{ total: number | string }>(
      'SELECT COUNT(*) AS total FROM loto_calls WHERE owner_id = $1',
      [ownerId],
    );
    return Number(rows[0].total);
  }

  async create(ownerId: string, { number, text, author }: CallDraft): Promise<Call> {
    const rows = await this.query<CallRow>(
      `INSERT INTO loto_calls (number, body, author, owner_id)
       VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      [number, text, author, ownerId],
    );
    return toCall(rows[0]);
  }

  async update(id: number, { number, text, author }: CallDraft): Promise<Call | null> {
    const rows = await this.query<CallRow>(
      `UPDATE loto_calls SET number = $2, body = $3, author = $4
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, number, text, author],
    );
    return rows.length ? toCall(rows[0]) : null;
  }

  async remove(id: number): Promise<void> {
    await this.query('DELETE FROM loto_calls WHERE id = $1', [id]);
  }

  private async query<Row extends object>(
    sql: string,
    params: unknown[] = [],
  ): Promise<Row[]> {
    await this.prepare();
    const result = await this.db.query<Row>(sql, params);
    return result.rows;
  }

  // Tạo bảng ở lần dùng đầu; lỗi thì lần sau thử lại.
  private prepare(): Promise<void> {
    this.ready ??= this.createTable().catch((error: unknown) => {
      this.ready = null;
      throw error;
    });
    return this.ready;
  }

  private async createTable(): Promise<void> {
    await this.db.query(
      `CREATE TABLE IF NOT EXISTS loto_calls (
         id SERIAL PRIMARY KEY,
         number INTEGER NOT NULL,
         body TEXT NOT NULL,
         author TEXT NOT NULL,
         owner_id TEXT NOT NULL
       )`,
    );
  }
}
