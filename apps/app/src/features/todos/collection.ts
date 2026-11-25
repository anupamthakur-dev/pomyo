export interface Todo {
  id: string;
  title: string;
  estimate: number;
  createdAt: number;
  done: boolean;
  targetReachedBy?: string;
showTargetNotice?: boolean;
}

const prefix = "pomyo.v2.todo.";

export class TodoCollection {
  private storage: Storage;
  private items: Todo[] = [];
  private listeners = new Set<() => void>();

  constructor(storage: Storage) {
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

  private read(id: string): Todo | null {
    const raw = this.storage.getItem(prefix + id);
    if (!raw) return null;
    try {
      const item = JSON.parse(raw);
      if (item?.id === id && typeof item.title === "string" && Number.isInteger(item.estimate)
        && item.estimate > 0 && Number.isFinite(item.createdAt) && typeof item.done === "boolean") return item;
    } catch { /* Ignore a damaged record while keeping other todos readable. */ }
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
    this.write({ ...(existing ?? { id: crypto.randomUUID(), createdAt: Date.now(), done: false }), title, estimate });
  }

 setDone(id: string, done: boolean) {
  const item = this.read(id);
  if (!item) return;

  this.write({ ...item, done, showTargetNotice: false });
}

completeAtTarget(id: string, sessionId: string, completed: number): boolean {
  const item = this.read(id);
  if (!item || completed < item.estimate) return false;

  if (item.done) return true;
  if (item.targetReachedBy === sessionId) return false;

  this.write({
    ...item,
    done: true,
    targetReachedBy: sessionId,
    showTargetNotice: true,
  });

  return true;
}

resolveTargetNotice(id: string, sessionId: string, extend: boolean): boolean {
  const item = this.read(id);
  if (!item?.done || item.targetReachedBy !== sessionId) return false;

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
    done: false,
    showTargetNotice: false,
  });

  return true;
}

  remove(id: string) {
    this.storage.removeItem(prefix + id);
    this.reload();
  }
}
