import type { Preferences } from "../../settings";
import type { Todo } from "../../todos/collection";
import type { SessionRecord } from "../../timer/engine/types";
import { POMYO_STORES, openPomyoDatabase, type OpenPomyoDatabaseOptions } from "./database";
import { assertUserId, requestResult, runInTransaction } from "./transactions";
import { OutboxRepository } from "./repositories";
import type {
  OutboxEntity,
  OutboxMutation,
  UserPreferencesRecord,
  UserSessionRecord,
  UserTodoRecord,
  UserTimerCheckpointRecord,
} from "./types";
import type { TimerCheckpoint } from "../../timer/engine/checkpoint";

export interface AuthenticatedPomyoSnapshot {
  readonly todos: UserTodoRecord[];
  readonly sessions: UserSessionRecord[];
  readonly preferences: UserPreferencesRecord | undefined;
  readonly outbox: OutboxMutation[];
}

export interface AuthenticatedPersistenceOptions extends OpenPomyoDatabaseOptions {
  readonly now?: () => number;
  readonly createId?: () => string;
}

function createMutation(
  userId: string,
  entity: OutboxEntity,
  operation: "upsert" | "delete",
  recordId: string,
  payload: unknown,
  idempotencyKey: string,
  now: number,
  createId: () => string,
): OutboxMutation {
  return {
    id: createId(),
    userId,
    entity,
    operation,
    recordId,
    payload,
    idempotencyKey,
    createdAt: now,
    attempts: 0,
    nextAttemptAt: now,
    status: "pending",
    leaseUntil: null,
  };
}

async function enqueueInTransaction(
  transaction: IDBTransaction,
  mutation: OutboxMutation,
): Promise<void> {
  const store = transaction.objectStore(POMYO_STORES.outbox);
  const existing = await requestResult(
    store.index("byUserIdempotencyKey").get([mutation.userId, mutation.idempotencyKey]),
  );
  if (!existing) await requestResult(store.add(mutation));
}

/**
 * Account-scoped IndexedDB persistence.
 *
 * Every domain write and its outbox entry commit in one IndexedDB transaction.
 * This class deliberately exposes asynchronous operations instead of adapting
 * IndexedDB to the synchronous guest KeyValueStorage contract.
 */
export class AuthenticatedPersistence {
  readonly userId: string;
  private readonly database: IDBDatabase;
  private readonly now: () => number;
  private readonly createId: () => string;

  constructor(
    database: IDBDatabase,
    userId: string,
    options: Pick<AuthenticatedPersistenceOptions, "now" | "createId"> = {},
  ) {
    assertUserId(userId);
    this.database = database;
    this.userId = userId;
    this.now = options.now ?? Date.now;
    this.createId = options.createId ?? (() => crypto.randomUUID());
  }

  async load(): Promise<AuthenticatedPomyoSnapshot> {
    const stores = [
      POMYO_STORES.todos,
      POMYO_STORES.sessions,
      POMYO_STORES.preferences,
      POMYO_STORES.outbox,
    ];
    return runInTransaction(this.database, stores, "readonly", async (tx) => {
      const todos = await requestResult(
        tx.objectStore(POMYO_STORES.todos).index("byUser").getAll(this.userId),
      ) as UserTodoRecord[];
      const sessions = await requestResult(
        tx.objectStore(POMYO_STORES.sessions).index("byUser").getAll(this.userId),
      ) as UserSessionRecord[];
      const preferences = await requestResult(
        tx.objectStore(POMYO_STORES.preferences).get(this.userId),
      ) as UserPreferencesRecord | undefined;
      const outbox = await requestResult(
        tx.objectStore(POMYO_STORES.outbox).index("byUser").getAll(this.userId),
      ) as OutboxMutation[];

      return {
        todos: todos.sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id)),
        sessions: sessions.sort((a, b) => b.completedAt - a.completedAt),
        preferences,
        outbox: outbox.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)),
      };
    });
  }

  async getTimerCheckpoint(checkpointId = "active-timer"): Promise<UserTimerCheckpointRecord | undefined> {
    return runInTransaction(this.database, POMYO_STORES.checkpoints, "readonly", (tx) =>
      requestResult(
        tx.objectStore(POMYO_STORES.checkpoints).get([this.userId, checkpointId]),
      ) as Promise<UserTimerCheckpointRecord | undefined>,
    );
  }

  async putTimerCheckpoint(
    checkpoint: TimerCheckpoint,
    checkpointId = "active-timer",
  ): Promise<UserTimerCheckpointRecord> {
    if (!checkpointId) throw new Error("Checkpoint ID is required.");
    const record: UserTimerCheckpointRecord = {
      userId: this.userId,
      checkpointId,
      checkpoint,
      updatedAt: this.now(),
    };
    await runInTransaction(this.database, POMYO_STORES.checkpoints, "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.checkpoints).put(record));
    });
    return record;
  }

  async deleteTimerCheckpoint(checkpointId = "active-timer"): Promise<void> {
    await runInTransaction(this.database, POMYO_STORES.checkpoints, "readwrite", async (tx) => {
      await requestResult(
        tx.objectStore(POMYO_STORES.checkpoints).delete([this.userId, checkpointId]),
      );
    });
  }

  async putTodo(todo: Todo): Promise<UserTodoRecord> {
    if (!todo.id) throw new Error("Todo ID is required.");
    let record!: UserTodoRecord;
    await runInTransaction(this.database, [POMYO_STORES.todos, POMYO_STORES.outbox], "readwrite", async (tx) => {
      const todoStore = tx.objectStore(POMYO_STORES.todos);
      const existing = await requestResult(todoStore.get([this.userId, todo.id])) as UserTodoRecord | undefined;
      const updatedAt = Math.max(this.now(), (existing?.updatedAt ?? 0) + 1);
      record = {
        ...todo,
        userId: this.userId,
        updatedAt,
        ...(existing?.syncVersion !== undefined ? { syncVersion: existing.syncVersion } : {}),
      };
      const mutation = createMutation(
        this.userId, "todo", "upsert", todo.id, record,
        `todo:${todo.id}:upsert:${updatedAt}:${this.createId()}`, updatedAt, this.createId,
      );
      await requestResult(todoStore.put(record));
      await enqueueInTransaction(tx, mutation);
    });
    return record;
  }

  async deleteTodo(todoId: string): Promise<void> {
    if (!todoId) throw new Error("Todo ID is required.");
    await runInTransaction(this.database, [POMYO_STORES.todos, POMYO_STORES.outbox], "readwrite", async (tx) => {
      const todoStore = tx.objectStore(POMYO_STORES.todos);
      const existing = await requestResult(todoStore.get([this.userId, todoId])) as UserTodoRecord | undefined;
      const now = Math.max(this.now(), (existing?.updatedAt ?? 0) + 1);
      const mutation = createMutation(
        this.userId, "todo", "delete", todoId,
        { baseVersion: existing?.syncVersion ?? null },
        `todo:${todoId}:delete:${now}:${this.createId()}`, now, this.createId,
      );
      await requestResult(todoStore.delete([this.userId, todoId]));
      await enqueueInTransaction(tx, mutation);
    });
  }

  async putSession(session: SessionRecord): Promise<UserSessionRecord> {
    if (!session.sessionId) throw new Error("Session ID is required.");
    const record: UserSessionRecord = { ...session, userId: this.userId };
    const now = this.now();
    const mutation = createMutation(
      this.userId, "session", "upsert", session.sessionId, record,
      `session:${session.sessionId}`, now, this.createId,
    );
    await runInTransaction(this.database, [POMYO_STORES.sessions, POMYO_STORES.outbox], "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.sessions).put(record));
      await enqueueInTransaction(tx, mutation);
    });
    return record;
  }

  async putPreferences(preferences: Preferences): Promise<UserPreferencesRecord> {
    let record!: UserPreferencesRecord;
    await runInTransaction(this.database, [POMYO_STORES.preferences, POMYO_STORES.outbox], "readwrite", async (tx) => {
      const store = tx.objectStore(POMYO_STORES.preferences);
      const existing = await requestResult(store.get(this.userId)) as UserPreferencesRecord | undefined;
      const updatedAt = Math.max(this.now(), (existing?.updatedAt ?? 0) + 1);
      record = {
        userId: this.userId,
        preferences: structuredClone(preferences),
        updatedAt,
        ...(existing?.syncVersion !== undefined ? { syncVersion: existing.syncVersion } : {}),
      };
      const mutation = createMutation(
        this.userId, "preferences", "upsert", this.userId, record,
        `preferences:${updatedAt}:${this.createId()}`, updatedAt, this.createId,
      );
      await requestResult(store.put(record));
      await enqueueInTransaction(tx, mutation);
    });
    return record;
  }

  async getTodo(todoId: string): Promise<UserTodoRecord | undefined> {
    return runInTransaction(this.database, POMYO_STORES.todos, "readonly", (tx) =>
      requestResult(tx.objectStore(POMYO_STORES.todos).get([this.userId, todoId])) as Promise<UserTodoRecord | undefined>,
    );
  }

  async getPreferences(): Promise<UserPreferencesRecord | undefined> {
    return runInTransaction(this.database, POMYO_STORES.preferences, "readonly", (tx) =>
      requestResult(tx.objectStore(POMYO_STORES.preferences).get(this.userId)) as Promise<UserPreferencesRecord | undefined>,
    );
  }

  async applyRemoteSnapshot(snapshot: {
    todos: UserTodoRecord[];
    sessions: UserSessionRecord[];
    preferences?: UserPreferencesRecord;
  }): Promise<void> {
    const stores = [
      POMYO_STORES.todos,
      POMYO_STORES.sessions,
      POMYO_STORES.preferences,
      POMYO_STORES.outbox,
    ];
    await runInTransaction(this.database, stores, "readwrite", async (tx) => {
      const todoStore = tx.objectStore(POMYO_STORES.todos);
      const sessionStore = tx.objectStore(POMYO_STORES.sessions);
      const preferencesStore = tx.objectStore(POMYO_STORES.preferences);
      const outboxStore = tx.objectStore(POMYO_STORES.outbox);
      const [localTodos, localOutbox] = await Promise.all([
        requestResult(todoStore.index("byUser").getAll(this.userId)) as Promise<UserTodoRecord[]>,
        requestResult(outboxStore.index("byUser").getAll(this.userId)) as Promise<OutboxMutation[]>,
      ]);
      const pending = new Set(localOutbox.map((item) => `${item.entity}:${item.recordId}`));
      const remoteTodoIds = new Set(snapshot.todos.map((todo) => todo.id));

      for (const local of localTodos) {
        if (pending.has(`todo:${local.id}`)) continue;
        // Only remove a row that was previously confirmed to exist in the cloud.
        if (local.syncVersion !== undefined && !remoteTodoIds.has(local.id)) {
          await requestResult(todoStore.delete([this.userId, local.id]));
        }
      }

      for (const remote of snapshot.todos) {
        if (remote.userId !== this.userId || pending.has(`todo:${remote.id}`)) continue;
        await requestResult(todoStore.put(remote));
      }

      for (const remote of snapshot.sessions) {
        if (remote.userId !== this.userId || pending.has(`session:${remote.sessionId}`)) continue;
        await requestResult(sessionStore.put(remote));
      }

      if (snapshot.preferences && snapshot.preferences.userId === this.userId
        && !pending.has(`preferences:${this.userId}`)) {
        await requestResult(preferencesStore.put(snapshot.preferences));
      }
    });
  }

  async setTodoSyncVersion(todoId: string, syncVersion: number): Promise<void> {
    if (!Number.isSafeInteger(syncVersion) || syncVersion < 1) throw new Error("Invalid Todo sync version.");
    await runInTransaction(this.database, POMYO_STORES.todos, "readwrite", async (tx) => {
      const store = tx.objectStore(POMYO_STORES.todos);
      const current = await requestResult(store.get([this.userId, todoId])) as UserTodoRecord | undefined;
      if (current) await requestResult(store.put({ ...current, syncVersion }));
    });
  }

  async setPendingTodoDeleteBaseVersion(todoId: string, syncVersion: number): Promise<void> {
    if (!Number.isSafeInteger(syncVersion) || syncVersion < 1) throw new Error("Invalid Todo sync version.");
    await runInTransaction(this.database, POMYO_STORES.outbox, "readwrite", async (tx) => {
      const store = tx.objectStore(POMYO_STORES.outbox);
      const records = await requestResult(store.index("byUser").getAll(this.userId)) as OutboxMutation[];
      for (const mutation of records) {
        if (mutation.entity !== "todo" || mutation.operation !== "delete" || mutation.recordId !== todoId) continue;
        await requestResult(store.put({
          ...mutation,
          payload: { baseVersion: syncVersion },
        }));
      }
    });
  }

  async setPreferencesSyncVersion(syncVersion: number): Promise<void> {
    if (!Number.isSafeInteger(syncVersion) || syncVersion < 1) throw new Error("Invalid preferences sync version.");
    await runInTransaction(this.database, POMYO_STORES.preferences, "readwrite", async (tx) => {
      const store = tx.objectStore(POMYO_STORES.preferences);
      const current = await requestResult(store.get(this.userId)) as UserPreferencesRecord | undefined;
      if (current) await requestResult(store.put({ ...current, syncVersion }));
    });
  }

  async listOutbox(): Promise<OutboxMutation[]> {
    return runInTransaction(this.database, POMYO_STORES.outbox, "readonly", (tx) =>
      requestResult(tx.objectStore(POMYO_STORES.outbox).index("byUser").getAll(this.userId)) as Promise<OutboxMutation[]>,
    );
  }

  async claimOutbox(options: { limit?: number; leaseMs?: number } = {}): Promise<OutboxMutation[]> {
    return new OutboxRepository(this.database).claimBatch(this.userId, options);
  }

  async acknowledgeOutbox(id: string): Promise<boolean> {
    return new OutboxRepository(this.database).acknowledge(this.userId, id);
  }

  async retryOutbox(id: string, retry: { nextAttemptAt: number; lastError?: string }): Promise<boolean> {
    return new OutboxRepository(this.database).retry(this.userId, id, retry);
  }

  async blockOutbox(id: string, reason: string): Promise<boolean> {
    return new OutboxRepository(this.database).block(this.userId, id, reason);
  }

  async saveSyncConflict(key: string, remoteRecord: unknown): Promise<void> {
    await runInTransaction(this.database, POMYO_STORES.metadata, "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.metadata).put({
        userId: this.userId,
        key: `sync-conflict:${key}`,
        value: remoteRecord,
        updatedAt: this.now(),
      }));
    });
  }

  async getSyncConflict(key: string): Promise<{ value: unknown; updatedAt: number } | undefined> {
    return runInTransaction(this.database, POMYO_STORES.metadata, "readonly", async (tx) => {
      const record = await requestResult(
        tx.objectStore(POMYO_STORES.metadata).get([this.userId, `sync-conflict:${key}`]),
      ) as { value: unknown; updatedAt: number } | undefined;
      return record ? { value: record.value, updatedAt: record.updatedAt } : undefined;
    });
  }

  async clearSyncConflict(key: string): Promise<void> {
    await runInTransaction(this.database, POMYO_STORES.metadata, "readwrite", async (tx) => {
      await requestResult(
        tx.objectStore(POMYO_STORES.metadata).delete([this.userId, `sync-conflict:${key}`]),
      );
    });
  }

  close(): void {
    this.database.close();
  }
}

/** Open the shared local database and create a persistence boundary for one user. */
export async function createAuthenticatedPersistence(
  userId: string,
  options: AuthenticatedPersistenceOptions = {},
): Promise<AuthenticatedPersistence> {
  assertUserId(userId);
  const database = await openPomyoDatabase(options);
  return new AuthenticatedPersistence(database, userId, options);
}
