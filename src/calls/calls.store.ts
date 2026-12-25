// Nơi lưu câu rao số.

export interface CallDraft {
  number: number;
  text: string;
  author: string;
}

export interface Call extends CallDraft {
  id: number;
  ownerId: string;
}

export interface CallStore {
  // Xếp theo số, cùng số thì câu thêm trước đứng trước.
  list(): Promise<Call[]>;
  find(id: number): Promise<Call | null>;
  countByOwner(ownerId: string): Promise<number>;
  create(ownerId: string, draft: CallDraft): Promise<Call>;
  update(id: number, draft: CallDraft): Promise<Call | null>;
  remove(id: number): Promise<void>;
}

export const CALL_STORE = Symbol('CALL_STORE');

// Bản lưu trong bộ nhớ, dùng cho test.
export class MemoryCallStore implements CallStore {
  private readonly calls = new Map<number, Call>();
  private nextId = 1;

  async list(): Promise<Call[]> {
    return [...this.calls.values()]
      .sort((a, b) => a.number - b.number || a.id - b.id)
      .map((call) => ({ ...call }));
  }

  async find(id: number): Promise<Call | null> {
    const call = this.calls.get(id);
    return call ? { ...call } : null;
  }

  async countByOwner(ownerId: string): Promise<number> {
    return [...this.calls.values()].filter((call) => call.ownerId === ownerId).length;
  }

  async create(ownerId: string, draft: CallDraft): Promise<Call> {
    const call = { id: this.nextId++, ownerId, ...draft };
    this.calls.set(call.id, call);
    return { ...call };
  }

  async update(id: number, draft: CallDraft): Promise<Call | null> {
    const call = this.calls.get(id);
    if (!call) return null;
    Object.assign(call, draft);
    return { ...call };
  }

  async remove(id: number): Promise<void> {
    this.calls.delete(id);
  }
}
