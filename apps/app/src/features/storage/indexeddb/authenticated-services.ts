import type { Preferences } from "../../settings";
import type { SessionRecord } from "../../timer/engine/types";
import type { Todo, TodoCompletion } from "../../todos/collection";
import type { AuthenticatedPomyoSnapshot, AuthenticatedPersistence } from "./authenticated-persistence";
import type { UserPreferencesRecord, UserSessionRecord, UserTodoRecord } from "./types";

const DEFAULT_PREFERENCES: Preferences = {
  timer: { durations: { focus: 1500, shortBreak: 300, longBreak: 900 }, flow: false },
  sound: { muted: false, volume: 0.5, cue: "soft" },
};

function sortTodos(items: Todo[]) {
  return items.sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}

export class AuthenticatedTodoCollection {
  private items: Todo[] = [];
  private readonly listeners = new Set<() => void>();
  private readonly persistence: AuthenticatedPersistence;
  constructor(persistence: AuthenticatedPersistence) {
    this.persistence = persistence;
  }

  hydrate(records: UserTodoRecord[]) {
    this.items = sortTodos(records.map(({ userId: _userId, updatedAt: _updatedAt, syncVersion: _syncVersion, ...todo }) => todo));
    this.emit();
  }
  getSnapshot = () => this.items;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  private emit() { this.listeners.forEach((listener) => listener()); }
  private get(id: string) { return this.items.find((item) => item.id === id); }
  private async put(todo: Todo) {
    await this.persistence.putTodo(todo);
    this.items = sortTodos([...this.items.filter((item) => item.id !== todo.id), todo]);
    this.emit();
  }
  async save(title: string, estimate: number, id?: string): Promise<void> {
    const normalized = title.trim();
    if (!normalized || normalized.length > 160) throw new Error("Enter a title of 1–160 characters.");
    if (!Number.isInteger(estimate) || estimate < 1 || estimate > 99) throw new Error("Choose 1–99 focus sessions.");
    const existing = id ? this.get(id) : undefined;
    if (id && !existing) throw new Error("This todo was removed.");
    const todo: Todo = { ...(existing ?? { id: crypto.randomUUID(), createdAt: Date.now(), completion: null }), title: normalized, estimate };
    await this.put(todo);
  }
  async completeManually(id: string): Promise<boolean> {
    const todo = this.get(id);
    if (!todo || todo.completion) return false;
    const completion: TodoCompletion = { completedAt: Date.now(), method: "manual" };
    await this.put({ ...todo, completion });
    return true;
  }
  async completeByTimer(id: string, sessionId: string): Promise<boolean> {
    const todo = this.get(id);
    if (!todo || todo.completion) return false;
    await this.put({ ...todo, completion: { completedAt: Date.now(), method: "timer", sessionId } });
    return true;
  }
  async completeAtTarget(id: string, sessionId: string, completed: number): Promise<boolean> {
    const todo = this.get(id);
    if (!todo || completed < todo.estimate) return false;
    if (todo.completion) return true;
    if (todo.targetReachedBy === sessionId) return false;
    await this.put({
      ...todo,
      completion: { completedAt: Date.now(), method: "timer", sessionId },
      targetReachedBy: sessionId,
      showTargetNotice: true,
    });
    return true;
  }
  async reopen(id: string): Promise<boolean> {
    const todo = this.get(id);
    if (!todo?.completion) return false;
    await this.put({ ...todo, completion: null, showTargetNotice: false });
    return true;
  }
  async resolveTargetNotice(id: string, sessionId: string, extend: boolean): Promise<boolean> {
    const todo = this.get(id);
    if (!todo?.completion || todo.targetReachedBy !== sessionId) return false;
    if (!extend) {
      if (!todo.showTargetNotice) return false;
      await this.put({ ...todo, showTargetNotice: false });
      return true;
    }
    if (todo.estimate >= 99) throw new Error("The maximum target is 99 sessions.");
    await this.put({ ...todo, estimate: todo.estimate + 1, completion: null, showTargetNotice: false });
    return true;
  }
  async remove(id: string): Promise<void> {
    await this.persistence.deleteTodo(id);
    this.items = this.items.filter((item) => item.id !== id);
    this.emit();
  }
}

export class AuthenticatedSessionHistory {
  private records: SessionRecord[] = [];
  private readonly listeners = new Set<() => void>();
  private readonly persistence: AuthenticatedPersistence;
  constructor(persistence: AuthenticatedPersistence) {
    this.persistence = persistence;
  }
  hydrate(records: UserSessionRecord[]) {
    this.records = records.map(({ userId: _userId, ...record }) => record).sort((a, b) => b.completedAt - a.completedAt);
    this.emit();
  }
  getSnapshot = (): readonly SessionRecord[] => this.records;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  private emit() { this.listeners.forEach((listener) => listener()); }
  async record(session: SessionRecord): Promise<void> {
    if (this.records.some((record) => record.sessionId === session.sessionId)) return;
    await this.persistence.putSession(session);
    this.records = [session, ...this.records].sort((a, b) => b.completedAt - a.completedAt);
    this.emit();
  }
  getAll() { return [...this.records]; }
  forTodo(id: string) { return this.records.filter((record) => record.mode === "focus" && record.todoId === id); }
  completedForTodo(id: string) { return this.records.filter((record) => record.mode === "focus" && record.status === "completed" && record.todoId === id); }
  countsByTodo() {
    const counts = new Map<string, number>();
    for (const record of this.records) {
      if (record.mode !== "focus" || record.status !== "completed" || !record.todoId) continue;
      counts.set(record.todoId, (counts.get(record.todoId) ?? 0) + 1);
    }
    return counts;
  }
}

export class AuthenticatedSettings {
  private readonly persistence: AuthenticatedPersistence;
  private value: Preferences = structuredClone(DEFAULT_PREFERENCES);
  private readonly listeners = new Set<() => void>();
  revision = 0;
  constructor(persistence: AuthenticatedPersistence) {
    this.persistence = persistence;
  }
  hydrate(record: UserPreferencesRecord | undefined) {
    this.value = structuredClone(record?.preferences ?? DEFAULT_PREFERENCES);
    this.revision++;
    this.emit();
  }
  getSnapshot = () => this.value;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  private emit() { this.listeners.forEach((listener) => listener()); }
  async save(draft: Preferences): Promise<void> {
    const next = structuredClone(draft);
    for (const key of ["focus", "shortBreak", "longBreak"] as const) {
      const seconds = next.timer.durations[key];
      if (!Number.isInteger(seconds) || seconds < 1 || seconds > 86400) throw new Error("Duration must be 1–86400 seconds.");
    }
    const { muted, volume, cue } = next.sound;
    if (typeof muted !== "boolean" || !Number.isFinite(volume) || volume < 0 || volume > 1 || !["bell", "soft"].includes(cue) || typeof next.timer.flow !== "boolean") {
      throw new Error("Invalid preferences.");
    }
    await this.persistence.putPreferences(next);
    this.value = next;
    this.revision++;
    this.emit();
  }
}

export function createAuthenticatedServices(persistence: AuthenticatedPersistence, snapshot: AuthenticatedPomyoSnapshot) {
  const todos = new AuthenticatedTodoCollection(persistence);
  const history = new AuthenticatedSessionHistory(persistence);
  const settings = new AuthenticatedSettings(persistence);
  todos.hydrate(snapshot.todos);
  history.hydrate(snapshot.sessions);
  settings.hydrate(snapshot.preferences);
  return { todos, history, settings };
}
