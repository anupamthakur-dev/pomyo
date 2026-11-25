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
    return this.focusRecords().filter(record => record.todoId === id);
  }
  countsByTodo(): Map<string, number> {
    const counts = new Map<string, number>();
    for (const record of this.focusRecords()) {
      if (record.todoId) counts.set(record.todoId, (counts.get(record.todoId) ?? 0) + 1);
    }
    return counts;
  }
  private focusRecords(): SessionRecord[] {
    const records: SessionRecord[] = [];
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (!key?.startsWith("pomyo.history.")) continue;
      try {
        const record = JSON.parse(this.storage.getItem(key) ?? "null");
        if (record?.mode === "focus" && typeof record.todoId === "string") records.push(record);
      } catch { /* Keep valid history readable alongside damaged entries. */ }
    }
    return records;
  }
}
export { TodoCollection } from "./collection";
