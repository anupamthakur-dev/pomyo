import type { Preferences } from "../../settings";
import type { Todo } from "../../todos/collection";
import type { SessionRecord } from "../../timer/engine/types";
import { POMYO_STORES, openPomyoDatabase, type OpenPomyoDatabaseOptions } from "./database";
import { assertUserId, requestResult, runInTransaction } from "./transactions";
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
    const updatedAt = this.now();
    const record: UserTodoRecord = { ...todo, userId: this.userId, updatedAt };
    const mutation = createMutation(
      this.userId, "todo", "upsert", todo.id, record,
      `todo:${todo.id}:upsert:${updatedAt}:${this.createId()}`, updatedAt, this.createId,
    );

    await runInTransaction(this.database, [POMYO_STORES.todos, POMYO_STORES.outbox], "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.todos).put(record));
      await enqueueInTransaction(tx, mutation);
    });
    return record;
  }

  async deleteTodo(todoId: string): Promise<void> {
    if (!todoId) throw new Error("Todo ID is required.");
    const now = this.now();
    const mutation = createMutation(
      this.userId, "todo", "delete", todoId, undefined,
      `todo:${todoId}:delete:${now}:${this.createId()}`, now, this.createId,
    );
    await runInTransaction(this.database, [POMYO_STORES.todos, POMYO_STORES.outbox], "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.todos).delete([this.userId, todoId]));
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
    const updatedAt = this.now();
    const record: UserPreferencesRecord = {
      userId: this.userId,
      preferences: structuredClone(preferences),
      updatedAt,
    };
    const mutation = createMutation(
      this.userId, "preferences", "upsert", this.userId, record,
      `preferences:${updatedAt}:${this.createId()}`, updatedAt, this.createId,
    );
    await runInTransaction(this.database, [POMYO_STORES.preferences, POMYO_STORES.outbox], "readwrite", async (tx) => {
      await requestResult(tx.objectStore(POMYO_STORES.preferences).put(record));
      await enqueueInTransaction(tx, mutation);
    });
    return record;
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
