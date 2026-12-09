import type { KeyValueStorage } from "../storage/guest/contracts";

// export interface Todo {
//   id: string;
//   title: string;
//   estimate: number;
//   createdAt: number;
//   done: boolean;
//   targetReachedBy?: string;
// showTargetNotice?: boolean;
// }

export interface Todo {
  id: string;
  title: string;
  estimate: number;
  createdAt: number;

  targetReachedBy?: string;
  showTargetNotice?: boolean;

  completion: TodoCompletion | null;
}

export type TodoCompletion =
  | {
      completedAt: number;
      method: "manual";
    }
  | {
      completedAt: number;
      method: "timer";
      sessionId: string;
    };

const prefix = "pomyo.v2.todo.";

export class TodoCollection {
  private storage: KeyValueStorage;
  private items: Todo[] = [];
  private listeners = new Set<() => void>();

  constructor(storage: KeyValueStorage) {
    this.storage = storage;
    this.reload();
  }

  getSnapshot = () => this.items;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  reload = () => {
    const items: Todo[] = [];
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (!key?.startsWith(prefix)) continue;
      const item = this.read(key.slice(prefix.length));
      if (item) items.push(item);
    }
    this.items = items.sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
    this.listeners.forEach(listener => listener());
  };

private isTodoCompletion(value: unknown): value is TodoCompletion {
  if (!value || typeof value !== "object") return false;

  const completion = value as Record<string, unknown>;

  if (!Number.isFinite(completion.completedAt)) return false;

  if (completion.method === "manual") return true;

  if (completion.method === "timer") {
    return (
      typeof completion.sessionId === "string" &&
      completion.sessionId.length > 0
    );
  }

  return false;
}

private isTodo(value: unknown): value is Todo {
  if (!value || typeof value !== "object") return false;

  const todo = value as Record<string, unknown>;

  return (
    todo.id === todo.id &&
    typeof todo.id === "string" &&
    typeof todo.title === "string" &&
    Number.isInteger(todo.estimate) &&
    (todo.estimate as number) > 0 &&
    typeof todo.createdAt === "number" &&
    Number.isFinite(todo.createdAt) &&
    (todo.completion === null ||
      this.isTodoCompletion(todo.completion))
  );
}

private read(id: string): Todo | null {
  const raw = this.storage.getItem(prefix + id);
  if (!raw) return null;

  try {
    const item: unknown = JSON.parse(raw);

    if (this.isTodo(item) && item.id === id) {
      return item;
    }
  } catch {
    // Ignore damaged records while keeping other todos readable.
  }

  return null;
}

  private write(item: Todo) {
    this.storage.setItem(prefix + item.id, JSON.stringify(item));
    this.reload();
  }

  save(title: string, estimate: number, id?: string) {
    title = title.trim();
    if (!title || title.length > 160) throw Error("Enter a title of 1–160 characters.");
    if (!Number.isInteger(estimate) || estimate < 1 || estimate > 99) throw Error("Choose 1–99 focus sessions.");
    const existing = id ? this.read(id) : null;
    if (id && !existing) throw Error("This todo was removed.");
    this.write({ ...(existing ?? { id: crypto.randomUUID(), createdAt: Date.now(), completion: null }), title, estimate });
  }

completeManually(id: string) {
  const todo = this.read(id);
  if (!todo || todo.completion) return false;

  this.write({
    ...todo,
    completion: {
      completedAt: Date.now(),
      method: "manual",
    },
  });
  return true;
}

completeByTimer(id: string, sessionId: string) {
  const todo = this.read(id);
  if (!todo || todo.completion) return;

  this.write({
    ...todo,
    completion: {
      completedAt: Date.now(),
      method: "timer",
      sessionId,
    },
  });
}

completeAtTarget(id: string, sessionId: string, completed: number): boolean {
  const item = this.read(id);
  if (!item || completed < item.estimate) return false;

  if (item.completion) return true;
  if (item.targetReachedBy === sessionId) return false;

  this.write({
    ...item,
    completion: {
      completedAt:Date.now(),
      method:"timer",
      sessionId
    },
    targetReachedBy: sessionId,
    showTargetNotice: true,
  });

  return true;
}
reopen(id: string): boolean {
  const item = this.read(id);
  if (!item || !item.completion) return false;

  this.write({
    ...item,
    completion: null,
    showTargetNotice: false,
  });

  return true;
}

resolveTargetNotice(id: string, sessionId: string, extend: boolean): boolean {
  const item = this.read(id);
  if (!item?.completion || item.targetReachedBy !== sessionId) return false;

  if (!extend) {
    if (!item.showTargetNotice) return false;
    this.write({ ...item, showTargetNotice: false });
    return true;
  }

  if (item.estimate >= 99) {
    throw new Error("The maximum target is 99 sessions.");
  }

  this.write({
    ...item,
    estimate: item.estimate + 1,
    completion: null,
    showTargetNotice: false,
  });

  return true;
}

  remove(id: string) {
    this.storage.removeItem(prefix + id);
    this.reload();
  }
}
