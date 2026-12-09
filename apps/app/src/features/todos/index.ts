import type { SessionRecord } from "../timer/engine/types";
import type { KeyValueStorage } from "../storage/guest/contracts";


// export interface SessionRecord {
//   sessionId: string;
//   mode: "focus" | "break";
//   durationMs: number;
//   todoId?: string | null;
//   phase?: string;
//   recovered?: boolean;
// }

export class SessionHistory {
  private storage: KeyValueStorage;
  private records: SessionRecord[] = [];
  private listeners = new Set<() => void>();

  constructor(storage: KeyValueStorage) {
    this.storage = storage;
    this.reload();
  }

  getSnapshot = (): readonly SessionRecord[] => this.records;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  record(session: SessionRecord) {
    // Stable session ID makes replay idempotent.
    this.storage.setItem(
      "pomyo.history." + session.sessionId,
      JSON.stringify(session),
    );

    this.reload();
  }

  reload() {
    const records: SessionRecord[] = [];

    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);

      if (!key?.startsWith("pomyo.history.")) continue;

      try {
        const record = JSON.parse(this.storage.getItem(key) ?? "null");

        if (
          record &&
          typeof record.sessionId === "string" &&
          (record.status === "completed" || record.status === "interrupted")
        ) {
          records.push(record);
        }
      } catch {
        // Skip corrupted records.
      }
    }

    this.records = records.sort(
      (a, b) => b.completedAt - a.completedAt,
    );

    for (const listener of this.listeners) {
      listener();
    }
  }

  getAll(): SessionRecord[] {
    return [...this.records];
  }

  forTodo(id: string): SessionRecord[] {
    return this.records.filter(
      (record) => record.mode === "focus" && record.todoId === id,
    );
  }

  completedForTodo(id: string): SessionRecord[] {
    return this.records.filter(
      (record) =>
        record.mode === "focus" &&
        record.status === "completed" &&
        record.todoId === id,
    );
  }

  countsByTodo(): Map<string, number> {
    const counts = new Map<string, number>();

    for (const record of this.records) {
      if (
        record.mode !== "focus" ||
        record.status !== "completed" ||
        !record.todoId
      ) {
        continue;
      }

      counts.set(
        record.todoId,
        (counts.get(record.todoId) ?? 0) + 1,
      );
    }

    return counts;
  }
}
export { TodoCollection } from "./collection";
export {useTodos} from "./hooks/useTodos";
