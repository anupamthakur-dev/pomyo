import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as defaultSupabase } from "../../libs/supabase";
import type { Preferences } from "../settings";
import type { Todo } from "../todos/collection";
import type { AuthenticatedPersistence } from "../storage/indexeddb/authenticated-persistence";
import type {
  OutboxMutation,
  UserPreferencesRecord,
  UserSessionRecord,
  UserTodoRecord,
} from "../storage/indexeddb/types";

type SyncStatus = "idle" | "syncing" | "error";

export interface SyncSnapshot {
  readonly status: SyncStatus;
  readonly lastSyncedAt: number | null;
  readonly pendingCount: number;
  readonly conflictCount: number;
  readonly error: string | null;
}

export interface PomyoSyncOptions {
  readonly client?: SupabaseClient;
  readonly now?: () => number;
  readonly pageSize?: number;
}

interface TodoRow {
  user_id: string;
  id: string;
  title: string;
  estimate: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  completion_method: "manual" | "timer" | null;
  completion_session_id: string | null;
  target_reached_by: string | null;
  show_target_notice: boolean;
  sync_version: number | string;
}

interface SessionRow {
  user_id: string;
  session_id: string;
  mode: "focus" | "break";
  phase: "focus" | "shortBreak" | "longBreak";
  status: "completed" | "interrupted";
  duration_ms: number | string;
  elapsed_ms: number | string;
  started_at: string | null;
  ended_at: string;
  todo_id: string | null;
  interruption_reason: "manual-reset" | "recovery-reset" | null;
  recovered: boolean;
}

interface PreferencesRow {
  user_id: string;
  focus_duration_seconds: number;
  short_break_duration_seconds: number;
  long_break_duration_seconds: number;
  flow_enabled: boolean;
  sound_muted: boolean;
  sound_volume: number | string;
  sound_cue: "bell" | "soft";
  updated_at: string;
  sync_version: number | string;
}

interface TodoRpcResult {
  status: "applied" | "conflict";
  record: TodoRow | null;
  sync_version: number | string | null;
}

interface PreferencesRpcResult {
  status: "applied" | "conflict";
  record: PreferencesRow | null;
  sync_version: number | string | null;
}

function toMillis(value: string | null): number | null {
  if (value === null) return null;
  const result = Date.parse(value);
  if (!Number.isFinite(result)) throw new Error("Supabase returned an invalid timestamp.");
  return result;
}

function toIso(value: number | null): string | null {
  if (value === null) return null;
  if (!Number.isFinite(value)) throw new Error("A local timestamp is invalid.");
  return new Date(value).toISOString();
}

function toSafeNumber(value: number | string, field: string): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result < 0) {
    throw new Error(`Supabase returned an invalid ${field}.`);
  }
  return result;
}

/**
 * PostgreSQL stores session millisecond values as bigint. Timer calculations
 * may retain fractional milliseconds, so normalize only at the cloud boundary.
 */
function toDatabaseMilliseconds(value: number, field: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`The local ${field} value is invalid.`);
  }
  const result = Math.round(value);
  if (!Number.isSafeInteger(result)) {
    throw new Error(`The local ${field} value exceeds the safe integer range.`);
  }
  return result;
}

function toPositiveVersion(value: number | string | null): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result < 1) {
    throw new Error("Supabase returned an invalid sync version.");
  }
  return result;
}

function mapTodoRow(row: TodoRow): UserTodoRecord {
  const createdAt = toMillis(row.created_at);
  const updatedAt = toMillis(row.updated_at);
  if (createdAt === null || updatedAt === null) throw new Error("Supabase returned an invalid Todo timestamp.");

  let completion: Todo["completion"] = null;
  const completedAt = toMillis(row.completed_at);
  if (completedAt !== null) {
    if (row.completion_method === "manual") {
      completion = { completedAt, method: "manual" };
    } else if (row.completion_method === "timer" && row.completion_session_id) {
      completion = { completedAt, method: "timer", sessionId: row.completion_session_id };
    } else {
      throw new Error(`Todo ${row.id} has an invalid completion payload.`);
    }
  }

  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    estimate: row.estimate,
    createdAt,
    completion,
    ...(row.target_reached_by ? { targetReachedBy: row.target_reached_by } : {}),
    showTargetNotice: row.show_target_notice,
    updatedAt,
    syncVersion: toPositiveVersion(row.sync_version),
  };
}

function mapSessionRow(row: SessionRow): UserSessionRecord {
  const startedAt = toMillis(row.started_at);
  const completedAt = toMillis(row.ended_at);
  if (completedAt === null) throw new Error(`Session ${row.session_id} has an invalid end timestamp.`);
  return {
    userId: row.user_id,
    sessionId: row.session_id,
    mode: row.mode,
    phase: row.phase,
    status: row.status,
    durationMs: toSafeNumber(row.duration_ms, "session duration"),
    elapsedMs: toSafeNumber(row.elapsed_ms, "session elapsed time"),
    startedAt,
    completedAt,
    todoId: row.todo_id,
    ...(row.interruption_reason ? { interruptionReason: row.interruption_reason } : {}),
    recovered: row.recovered,
  };
}

function mapPreferencesRow(row: PreferencesRow): UserPreferencesRecord {
  const updatedAt = toMillis(row.updated_at);
  if (updatedAt === null) throw new Error("Supabase returned an invalid preferences timestamp.");
  const preferences: Preferences = {
    timer: {
      durations: {
        focus: row.focus_duration_seconds,
        shortBreak: row.short_break_duration_seconds,
        longBreak: row.long_break_duration_seconds,
      },
      flow: row.flow_enabled,
    },
    sound: {
      muted: row.sound_muted,
      volume: Number(row.sound_volume),
      cue: row.sound_cue,
    },
  };
  return {
    userId: row.user_id,
    preferences,
    updatedAt,
    syncVersion: toPositiveVersion(row.sync_version),
  };
}

function todoToRpcRecord(todo: UserTodoRecord) {
  return {
    id: todo.id,
    title: todo.title,
    estimate: todo.estimate,
    created_at: toIso(todo.createdAt),
    completed_at: toIso(todo.completion?.completedAt ?? null),
    completion_method: todo.completion?.method ?? null,
    completion_session_id: todo.completion?.method === "timer" ? todo.completion.sessionId : null,
    target_reached_by: todo.targetReachedBy ?? null,
    show_target_notice: todo.showTargetNotice ?? false,
  };
}

function preferencesToRpcRecord(preferences: Preferences) {
  return {
    focus_duration_seconds: preferences.timer.durations.focus,
    short_break_duration_seconds: preferences.timer.durations.shortBreak,
    long_break_duration_seconds: preferences.timer.durations.longBreak,
    flow_enabled: preferences.timer.flow,
    sound_muted: preferences.sound.muted,
    sound_volume: preferences.sound.volume,
    sound_cue: preferences.sound.cue,
  };
}

function sessionToRow(session: UserSessionRecord, todoId: string | null) {
  const durationMs = toDatabaseMilliseconds(session.durationMs, "session duration");
  const elapsedMs = Math.min(
    toDatabaseMilliseconds(session.elapsedMs, "session elapsed time"),
    durationMs,
  );

  return {
    user_id: session.userId,
    session_id: session.sessionId,
    mode: session.mode,
    phase: session.phase,
    status: session.status,
    duration_ms: durationMs,
    elapsed_ms: elapsedMs,
    started_at: toIso(session.startedAt),
    ended_at: toIso(session.completedAt),
    todo_id: todoId,
    interruption_reason: session.interruptionReason ?? null,
    recovered: session.recovered,
  };
}

function mutationKey(mutation: OutboxMutation): string {
  return `${mutation.entity}:${mutation.recordId}`;
}

function backoffMs(attempts: number): number {
  return Math.min(300_000, 1_000 * (2 ** Math.min(attempts, 8)));
}

function isTodoRpcResult(value: unknown): value is TodoRpcResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return (result.status === "applied" || result.status === "conflict")
    && ("record" in result);
}

function isPreferencesRpcResult(value: unknown): value is PreferencesRpcResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return (result.status === "applied" || result.status === "conflict")
    && ("record" in result)
    && ("sync_version" in result);
}

/**
 * Cloud synchronization coordinator. It is deliberately independent of React
 * and operates only on the authenticated user's IndexedDB boundary.
 */
export class PomyoSyncEngine {
  private readonly persistence: AuthenticatedPersistence;
  private readonly client: SupabaseClient;
  private readonly now: () => number;
  private readonly pageSize: number;
  private readonly listeners = new Set<() => void>();
  private state: SyncSnapshot = Object.freeze({
    status: "idle",
    lastSyncedAt: null,
    pendingCount: 0,
    conflictCount: 0,
    error: null,
  });
  private running: Promise<SyncSnapshot> | null = null;
  private rerunRequested = false;
  private disposed = false;
  private started = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(persistence: AuthenticatedPersistence, options: PomyoSyncOptions = {}) {
    this.persistence = persistence;
    this.client = options.client ?? defaultSupabase;
    this.now = options.now ?? Date.now;
    this.pageSize = Math.max(100, Math.min(1000, options.pageSize ?? 500));
  }

  getSnapshot = (): SyncSnapshot => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private publish(next: SyncSnapshot) {
    this.state = Object.freeze(next);
    for (const listener of [...this.listeners]) listener();
  }

  start(): void {
    if (this.started || this.disposed) return;
    this.started = true;
    window.addEventListener("online", this.handleWake);
    window.addEventListener("focus", this.handleWake);
    document.addEventListener("visibilitychange", this.handleVisibility);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    window.removeEventListener("online", this.handleWake);
    window.removeEventListener("focus", this.handleWake);
    document.removeEventListener("visibilitychange", this.handleVisibility);
    this.listeners.clear();
  }

  whenIdle(): Promise<void> {
    return this.running ? this.running.then(() => undefined) : Promise.resolve();
  }

  requestSync(): void {
    if (this.running) {
      this.rerunRequested = true;
      return;
    }
    void this.syncNow();
  }

  syncNow(): Promise<SyncSnapshot> {
    if (this.disposed) return Promise.resolve(this.state);
    if (this.running) {
      this.rerunRequested = true;
      return this.running;
    }

    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.running = (async () => {
      do {
        this.rerunRequested = false;
        this.publish({ ...this.state, status: "syncing", error: null });
        try {
          await this.pullCloudSnapshot();
          await this.pushOutbox();
          const outbox = await this.persistence.listOutbox();
          this.publish({
            status: "idle",
            lastSyncedAt: this.now(),
            pendingCount: outbox.filter((item) => item.status !== "blocked").length,
            conflictCount: outbox.filter((item) => item.status === "blocked").length,
            error: null,
          });
        } catch (error) {
          const outbox = await this.persistence.listOutbox().catch(() => []);
          this.publish({
            ...this.state,
            status: "error",
            pendingCount: outbox.filter((item) => item.status !== "blocked").length,
            conflictCount: outbox.filter((item) => item.status === "blocked").length,
            error: error instanceof Error ? error.message : "Cloud synchronization failed.",
          });
        }
      } while (this.rerunRequested && !this.disposed);
      const remaining = await this.persistence.listOutbox().catch(() => []);
      this.scheduleRetry(remaining);
      return this.state;
    })().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private scheduleRetry(outbox: OutboxMutation[]): void {
    if (this.disposed) return;
    const dueTimes = outbox.flatMap((item) => {
      if (item.status === "pending") return [item.nextAttemptAt];
      if (item.status === "processing" && item.leaseUntil !== null) return [item.leaseUntil];
      return [];
    });
    if (!dueTimes.length) return;
    const nextAt = Math.min(...dueTimes);
    const remaining = nextAt - this.now();
    const delay = remaining <= 0 ? 30_000 : Math.max(1_000, remaining);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.requestSync();
    }, delay);
  }

  private handleWake = () => this.requestSync();

  private handleVisibility = () => {
    if (document.visibilityState === "visible") this.requestSync();
  };

  private async fetchTodos(): Promise<UserTodoRecord[]> {
    const rows: TodoRow[] = [];
    for (let from = 0; ; from += this.pageSize) {
      const to = from + this.pageSize - 1;
      const { data, error } = await this.client
        .from("todos")
        .select("*")
        .eq("user_id", this.persistence.userId)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to);
      if (error) throw error;
      const page = (data ?? []) as TodoRow[];
      rows.push(...page);
      if (page.length < this.pageSize) break;
    }
    return rows.map(mapTodoRow);
  }

  private async fetchSessions(): Promise<UserSessionRecord[]> {
    const rows: SessionRow[] = [];
    for (let from = 0; ; from += this.pageSize) {
      const to = from + this.pageSize - 1;
      const { data, error } = await this.client
        .from("sessions")
        .select("*")
        .eq("user_id", this.persistence.userId)
        .order("ended_at", { ascending: true })
        .order("session_id", { ascending: true })
        .range(from, to);
      if (error) throw error;
      const page = (data ?? []) as SessionRow[];
      rows.push(...page);
      if (page.length < this.pageSize) break;
    }
    return rows.map(mapSessionRow);
  }

  private async fetchPreferences(): Promise<UserPreferencesRecord | undefined> {
    const { data, error } = await this.client
      .from("user_preferences")
      .select("*")
      .eq("user_id", this.persistence.userId)
      .maybeSingle();
    if (error) throw error;
    return data ? mapPreferencesRow(data as PreferencesRow) : undefined;
  }

  private async pullCloudSnapshot(): Promise<void> {
    const [todos, sessions, preferences] = await Promise.all([
      this.fetchTodos(),
      this.fetchSessions(),
      this.fetchPreferences(),
    ]);
    await this.persistence.applyRemoteSnapshot({ todos, sessions, preferences });
  }

  private async pushOutbox(): Promise<void> {
    // Process bounded batches. Superseded mutations are discarded only when a
    // newer mutation for the same record is known to exist in the local outbox.
    for (;;) {
      const beforeClaim = await this.persistence.listOutbox();
      const claimed = await this.persistence.claimOutbox({ limit: 100 });
      if (!claimed.length) return;

      const all = [...beforeClaim];
      for (const item of claimed) {
        if (!all.some((candidate) => candidate.id === item.id)) all.push(item);
      }
      const latestByKey = new Map<string, OutboxMutation>();
      for (const item of all) {
        const key = mutationKey(item);
        const current = latestByKey.get(key);
        if (!current || item.createdAt > current.createdAt ||
          (item.createdAt === current.createdAt && item.id.localeCompare(current.id) > 0)) {
          latestByKey.set(key, item);
        }
      }

      const ordered = [...claimed].sort((a, b) => {
        const priority = (item: OutboxMutation) => item.entity === "todo" ? 0 : item.entity === "preferences" ? 1 : 2;
        return priority(a) - priority(b) || a.createdAt - b.createdAt;
      });

      for (const mutation of ordered) {
        if (this.disposed) return;
        const latest = latestByKey.get(mutationKey(mutation));
        if (!latest || latest.id !== mutation.id) {
          await this.persistence.acknowledgeOutbox(mutation.id);
          continue;
        }

        try {
          const applied = await this.pushMutation(mutation);
          const superseded = all.filter((item) => mutationKey(item) === mutationKey(mutation));
          for (const item of superseded) {
            if (applied || item.id !== mutation.id) {
              await this.persistence.acknowledgeOutbox(item.id);
            }
          }
        } catch (error) {
          await this.persistence.retryOutbox(mutation.id, {
            nextAttemptAt: this.now() + backoffMs(mutation.attempts),
            lastError: error instanceof Error ? error.message : "Cloud write failed.",
          });
        }
      }

      // A batch containing only delayed or blocked items will not make progress.
      const remaining = await this.persistence.listOutbox();
      if (!remaining.some((item) => item.status === "pending" && item.nextAttemptAt <= this.now())) return;
    }
  }

  private async pushMutation(mutation: OutboxMutation): Promise<boolean> {
    switch (mutation.entity) {
      case "todo":
        return this.pushTodo(mutation);
      case "preferences":
        return this.pushPreferences(mutation);
      case "session":
        await this.pushSession(mutation);
        return true;
    }
  }

  private async pushTodo(mutation: OutboxMutation): Promise<boolean> {
    const current = await this.persistence.getTodo(mutation.recordId);
    if (mutation.operation === "delete") {
      const payload = mutation.payload as { baseVersion?: number | null } | undefined;
      const baseVersion = payload?.baseVersion ?? null;
      const { data, error } = await this.client.rpc("pomyo_sync_todo", {
        p_operation: "delete",
        p_todo_id: mutation.recordId,
        p_base_version: baseVersion,
        p_record: null,
      });
      if (error) throw error;
      if (!isTodoRpcResult(data)) throw new Error("Supabase returned an invalid Todo delete response.");
      if (data.status === "conflict") {
        await this.persistence.blockOutbox(mutation.id, `Todo conflict. Cloud version ${data.sync_version ?? "unknown"} must be reviewed.`);
        await this.persistence.saveSyncConflict(`todo:${mutation.recordId}`, data.record);
        return false;
      }
      return true;
    }

    if (!current) {
      throw new Error("The local Todo disappeared before its queued upsert was synchronized.");
    }
    const { data, error } = await this.client.rpc("pomyo_sync_todo", {
      p_operation: "upsert",
      p_todo_id: current.id,
      p_base_version: current.syncVersion ?? null,
      p_record: todoToRpcRecord(current),
    });
    if (error) throw error;
    if (!isTodoRpcResult(data)) throw new Error("Supabase returned an invalid Todo upsert response.");
    if (data.status === "conflict") {
      await this.persistence.blockOutbox(mutation.id, `Todo conflict. Cloud version ${data.sync_version ?? "unknown"} must be reviewed.`);
      await this.persistence.saveSyncConflict(`todo:${mutation.recordId}`, data.record);
      return false;
    }
    const appliedVersion = toPositiveVersion(data.sync_version);
    await this.persistence.setTodoSyncVersion(mutation.recordId, appliedVersion);
    // If the user deleted this Todo while its upsert was in flight, the delete
    // was created with the previous base version. Advance it to this successful
    // write so the same device does not manufacture a stale-version conflict.
    await this.persistence.setPendingTodoDeleteBaseVersion(mutation.recordId, appliedVersion);
    return true;
  }

  private async pushPreferences(mutation: OutboxMutation): Promise<boolean> {
    const current = await this.persistence.getPreferences();
    if (!current) throw new Error("Local preferences disappeared before synchronization.");
    const { data, error } = await this.client.rpc("pomyo_sync_preferences", {
      p_base_version: current.syncVersion ?? null,
      p_record: preferencesToRpcRecord(current.preferences),
    });
    if (error) throw error;
    if (!isPreferencesRpcResult(data)) throw new Error("Supabase returned an invalid preferences response.");
    if (data.status === "conflict") {
      await this.persistence.blockOutbox(mutation.id, `Preferences conflict. Cloud version ${data.sync_version ?? "unknown"} must be reviewed.`);
      await this.persistence.saveSyncConflict("preferences", data.record);
      return false;
    }
    await this.persistence.setPreferencesSyncVersion(toPositiveVersion(data.sync_version));
    return true;
  }

  private async pushSession(mutation: OutboxMutation): Promise<void> {
    const session = mutation.payload as UserSessionRecord | undefined;
    if (!session || session.userId !== this.persistence.userId) {
      throw new Error("The queued session payload is invalid.");
    }

    let todoId = session.todoId ?? null;
    if (todoId) {
      const { data, error } = await this.client
        .from("todos")
        .select("id")
        .eq("user_id", this.persistence.userId)
        .eq("id", todoId)
        .maybeSingle();
      if (error) throw error;
      if (!data) todoId = null;
    }

    const { error } = await this.client
      .from("sessions")
      .upsert(sessionToRow(session, todoId), {
        onConflict: "user_id,session_id",
        ignoreDuplicates: true,
      });
    if (error) throw error;
  }
}
