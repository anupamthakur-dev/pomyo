import { POMYO_STORES } from "./database";
import { assertUserId, requestResult, runInTransaction } from "./transactions";
import type {
  EnqueueMutationInput,
  OutboxMutation,
  RetryMutationInput,
  UserPreferencesRecord,
  UserSessionRecord,
  UserTimerCheckpointRecord,
  UserTodoRecord,
} from "./types";

export class TodoRepository {
  private readonly database: IDBDatabase;
  constructor( database: IDBDatabase) {
    this.database = database;
  }

  async put(record: UserTodoRecord): Promise<void> {
    assertUserId(record.userId);
    if (!record.id) throw new Error("Todo ID is required.");
    await runInTransaction(this.database, POMYO_STORES.todos, "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.todos).put(record));
    });
  }

  async get(userId: string, id: string): Promise<UserTodoRecord | undefined> {
    assertUserId(userId);
    return runInTransaction(this.database, POMYO_STORES.todos, "readonly", (tx) =>
      requestResult(tx.objectStore(POMYO_STORES.todos).get([userId, id])) as Promise<UserTodoRecord | undefined>,
    );
  }

  async list(userId: string): Promise<UserTodoRecord[]> {
    assertUserId(userId);
    return runInTransaction(this.database, POMYO_STORES.todos, "readonly", (tx) =>
      requestResult(tx.objectStore(POMYO_STORES.todos).index("byUser").getAll(userId)) as Promise<UserTodoRecord[]>,
    );
  }

  async delete(userId: string, id: string): Promise<void> {
    assertUserId(userId);
    await runInTransaction(this.database, POMYO_STORES.todos, "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.todos).delete([userId, id]));
    });
  }
}

export class SessionRepository {
  private readonly database:IDBDatabase;
  constructor( database: IDBDatabase) {
    this.database = database;
  }

  /** Stable [userId, sessionId] key makes retries/replays idempotent. */
  async put(record: UserSessionRecord): Promise<void> {
    assertUserId(record.userId);
    if (!record.sessionId) throw new Error("Session ID is required.");
    await runInTransaction(this.database, POMYO_STORES.sessions, "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.sessions).put(record));
    });
  }

  async get(userId: string, sessionId: string): Promise<UserSessionRecord | undefined> {
    assertUserId(userId);
    return runInTransaction(this.database, POMYO_STORES.sessions, "readonly", (tx) =>
      requestResult(tx.objectStore(POMYO_STORES.sessions).get([userId, sessionId])) as Promise<UserSessionRecord | undefined>,
    );
  }

  async list(userId: string): Promise<UserSessionRecord[]> {
    assertUserId(userId);
    return runInTransaction(this.database, POMYO_STORES.sessions, "readonly", (tx) =>
      requestResult(tx.objectStore(POMYO_STORES.sessions).index("byUser").getAll(userId)) as Promise<UserSessionRecord[]>,
    );
  }

  async listForTodo(userId: string, todoId: string): Promise<UserSessionRecord[]> {
    assertUserId(userId);
    return runInTransaction(this.database, POMYO_STORES.sessions, "readonly", (tx) =>
      requestResult(
        tx.objectStore(POMYO_STORES.sessions).index("byUserTodoId").getAll([userId, todoId]),
      ) as Promise<UserSessionRecord[]>,
    );
  }
}

export class PreferencesRepository {
  private readonly database: IDBDatabase;

  constructor(database: IDBDatabase) {
    this.database = database;
  }

  async get(userId: string): Promise<UserPreferencesRecord | undefined> {
    assertUserId(userId);
    return runInTransaction(this.database, POMYO_STORES.preferences, "readonly", (tx) =>
      requestResult(tx.objectStore(POMYO_STORES.preferences).get(userId)) as Promise<UserPreferencesRecord | undefined>,
    );
  }

  async put(record: UserPreferencesRecord): Promise<void> {
    assertUserId(record.userId);
    await runInTransaction(this.database, POMYO_STORES.preferences, "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.preferences).put(record));
    });
  }
}

export class CheckpointRepository {
  private readonly database: IDBDatabase;
  constructor(database: IDBDatabase) {
    this.database = database;
  }

  async get(userId: string, checkpointId = "active-timer"): Promise<UserTimerCheckpointRecord | undefined> {
    assertUserId(userId);
    return runInTransaction(this.database, POMYO_STORES.checkpoints, "readonly", (tx) =>
      requestResult(tx.objectStore(POMYO_STORES.checkpoints).get([userId, checkpointId])) as Promise<UserTimerCheckpointRecord | undefined>,
    );
  }

  async put(record: UserTimerCheckpointRecord): Promise<void> {
    assertUserId(record.userId);
    if (!record.checkpointId) throw new Error("Checkpoint ID is required.");
    await runInTransaction(this.database, POMYO_STORES.checkpoints, "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.checkpoints).put(record));
    });
  }

  async delete(userId: string, checkpointId = "active-timer"): Promise<void> {
    assertUserId(userId);
    await runInTransaction(this.database, POMYO_STORES.checkpoints, "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.checkpoints).delete([userId, checkpointId]));
    });
  }
}

export class OutboxRepository {
   private readonly database: IDBDatabase;
  constructor(database: IDBDatabase) {
    this.database = database;
  }

  /** Enqueue is idempotent per user and caller-provided logical mutation key. */
  async enqueue(input: EnqueueMutationInput): Promise<OutboxMutation> {
    assertUserId(input.userId);
    if (!input.id || !input.idempotencyKey || !input.recordId) {
      throw new Error("Outbox ID, idempotency key, and record ID are required.");
    }

    return runInTransaction(this.database, POMYO_STORES.outbox, "readwrite", async (tx) => {
      const store = tx.objectStore(POMYO_STORES.outbox);
      const index = store.index("byUserIdempotencyKey");
      const existing = await requestResult(
        index.get([input.userId, input.idempotencyKey]),
      ) as OutboxMutation | undefined;
      if (existing) return existing;

      const createdAt = input.createdAt ?? Date.now();
      const mutation: OutboxMutation = {
        ...input,
        createdAt,
        attempts: 0,
        nextAttemptAt: input.nextAttemptAt ?? createdAt,
        status: "pending",
        leaseUntil: null,
      };
      await requestResult(store.add(mutation));
      return mutation;
    });
  }

  async list(userId: string): Promise<OutboxMutation[]> {
    assertUserId(userId);
    return runInTransaction(this.database, POMYO_STORES.outbox, "readonly", (tx) =>
      requestResult(tx.objectStore(POMYO_STORES.outbox).index("byUser").getAll(userId)) as Promise<OutboxMutation[]>,
    );
  }

  /**
   * Atomically leases ready or abandoned entries. Concurrent tabs cannot claim
   * the same mutation in overlapping readwrite transactions.
   */
  async claimBatch(
    userId: string,
    options: { limit?: number; leaseMs?: number; now?: number } = {},
  ): Promise<OutboxMutation[]> {
    assertUserId(userId);
    const now = options.now ?? Date.now();
    const limit = Math.max(1, Math.min(100, Math.floor(options.limit ?? 20)));
    const leaseMs = Math.max(1_000, options.leaseMs ?? 30_000);

    return runInTransaction(this.database, POMYO_STORES.outbox, "readwrite", async (tx) => {
      const store = tx.objectStore(POMYO_STORES.outbox);
      const records = await requestResult(store.index("byUser").getAll(userId)) as OutboxMutation[];
      const ready = records
        .filter((item) =>
          (item.status === "pending" && item.nextAttemptAt <= now) ||
          (item.status === "processing" && (item.leaseUntil ?? 0) <= now),
        )
        .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
        .slice(0, limit);

      const claimed = ready.map((item) => ({
        ...item,
        status: "processing" as const,
        leaseUntil: now + leaseMs,
      }));
      for (const item of claimed) await requestResult(store.put(item));
      return claimed;
    });
  }

  async acknowledge(userId: string, id: string): Promise<boolean> {
    assertUserId(userId);
    return runInTransaction(this.database, POMYO_STORES.outbox, "readwrite", async (tx) => {
      const store = tx.objectStore(POMYO_STORES.outbox);
      const current = await requestResult(store.get(id)) as OutboxMutation | undefined;
      if (!current || current.userId !== userId) return false;
      await requestResult(store.delete(id));
      return true;
    });
  }

  async block(userId: string, id: string, reason: string): Promise<boolean> {
    assertUserId(userId);
    return runInTransaction(this.database, POMYO_STORES.outbox, "readwrite", async (tx) => {
      const store = tx.objectStore(POMYO_STORES.outbox);
      const current = await requestResult(store.get(id)) as OutboxMutation | undefined;
      if (!current || current.userId !== userId) return false;
      const next: OutboxMutation = {
        ...current,
        status: "blocked",
        leaseUntil: null,
        lastError: reason,
      };
      await requestResult(store.put(next));
      return true;
    });
  }

  async retry(userId: string, id: string, retry: RetryMutationInput): Promise<boolean> {
    assertUserId(userId);
    return runInTransaction(this.database, POMYO_STORES.outbox, "readwrite", async (tx) => {
      const store = tx.objectStore(POMYO_STORES.outbox);
      const current = await requestResult(store.get(id)) as OutboxMutation | undefined;
      if (!current || current.userId !== userId) return false;
      const next: OutboxMutation = {
        ...current,
        status: "pending",
        attempts: current.attempts + 1,
        nextAttemptAt: retry.nextAttemptAt,
        leaseUntil: null,
        ...(retry.lastError ? { lastError: retry.lastError } : {}),
      };
      await requestResult(store.put(next));
      return true;
    });
  }
}
