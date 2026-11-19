export interface SessionRecord {
  sessionId: string;
  mode: "focus" | "break";
  durationMs: number;
  todoId?: string | null;
  phase?: string;
  recovered?: boolean;
}
export class SessionHistory {
  private storage: Storage;

  constructor(storage: Storage) {
    this.storage = storage;
  }
  record(session: SessionRecord) {
    // One stable key per session makes replay idempotent.
    this.storage.setItem("pomyo.history." + session.sessionId, JSON.stringify(session));
  }
  forTodo(id: string): SessionRecord[] {
    const records: SessionRecord[] = [];
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (!key?.startsWith("pomyo.history.")) continue;
      const record = JSON.parse(this.storage.getItem(key)!);
      if (record?.mode === "focus" && record.todoId === id) records.push(record);
    }
    return records;
  }
}
