export const POMYO_DATABASE_NAME = "pomyo-local";
export const POMYO_DATABASE_VERSION = 1;

export const POMYO_STORES = {
  todos: "todos",
  sessions: "sessions",
  preferences: "preferences",
  checkpoints: "checkpoints",
  outbox: "outbox",
  metadata: "metadata",
} as const;

export type PomyoStoreName = (typeof POMYO_STORES)[keyof typeof POMYO_STORES];

export interface OpenPomyoDatabaseOptions {
  readonly name?: string;
  readonly version?: number;
  readonly factory?: IDBFactory;
  readonly onBlocked?: () => void;
  readonly onVersionChange?: () => void;
}

function getOrCreateStore(
  database: IDBDatabase,
  transaction: IDBTransaction,
  name: string,
  options: IDBObjectStoreParameters,
): IDBObjectStore {
  return database.objectStoreNames.contains(name)
    ? transaction.objectStore(name)
    : database.createObjectStore(name, options);
}

function ensureIndex(
  store: IDBObjectStore,
  name: string,
  keyPath: string | string[],
  options: IDBIndexParameters = { unique: false },
): void {
  if (!store.indexNames.contains(name)) store.createIndex(name, keyPath, options);
}

/** Additive schema setup. Future schema changes must increment the DB version. */
function createSchema(database: IDBDatabase, transaction: IDBTransaction): void {
  const todos = getOrCreateStore(database, transaction, POMYO_STORES.todos, {
    keyPath: ["userId", "id"],
  });
  ensureIndex(todos, "byUser", "userId");
  ensureIndex(todos, "byUserCreatedAt", ["userId", "createdAt"]);

  const sessions = getOrCreateStore(database, transaction, POMYO_STORES.sessions, {
    keyPath: ["userId", "sessionId"],
  });
  ensureIndex(sessions, "byUser", "userId");
  ensureIndex(sessions, "byUserCompletedAt", ["userId", "completedAt"]);
  ensureIndex(sessions, "byUserTodoId", ["userId", "todoId"]);

  getOrCreateStore(database, transaction, POMYO_STORES.preferences, { keyPath: "userId" });
  getOrCreateStore(database, transaction, POMYO_STORES.checkpoints, {
    keyPath: ["userId", "checkpointId"],
  });

  const outbox = getOrCreateStore(database, transaction, POMYO_STORES.outbox, { keyPath: "id" });
  ensureIndex(outbox, "byUser", "userId");
  ensureIndex(outbox, "byUserCreatedAt", ["userId", "createdAt"]);
  ensureIndex(outbox, "byUserStatus", ["userId", "status"]);
  ensureIndex(outbox, "byUserIdempotencyKey", ["userId", "idempotencyKey"], { unique: true });

  getOrCreateStore(database, transaction, POMYO_STORES.metadata, {
    keyPath: ["userId", "key"],
  });
}

/** Opens the local database and applies additive schema upgrades. */
export function openPomyoDatabase(
  options: OpenPomyoDatabaseOptions = {},
): Promise<IDBDatabase> {
  const factory = options.factory ?? globalThis.indexedDB;
  if (!factory) return Promise.reject(new Error("IndexedDB is not available in this environment."));

  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(
        options.name ?? POMYO_DATABASE_NAME,
        options.version ?? POMYO_DATABASE_VERSION,
      );
    } catch (error) {
      reject(error);
      return;
    }

    request.onupgradeneeded = () => {
      if (request.transaction) createSchema(request.result, request.transaction);
    };
    request.onblocked = () => options.onBlocked?.();
    request.onerror = () => reject(request.error ?? new Error("Unable to open Pomyo database."));
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        options.onVersionChange?.();
      };
      resolve(database);
    };
  });
}

export function deletePomyoDatabase(
  name = POMYO_DATABASE_NAME,
  factory: IDBFactory = globalThis.indexedDB,
): Promise<void> {
  if (!factory) return Promise.reject(new Error("IndexedDB is not available in this environment."));
  return new Promise((resolve, reject) => {
    const request = factory.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("Unable to delete Pomyo database."));
    request.onblocked = () => reject(new Error("Pomyo database deletion is blocked by an open connection."));
  });
}
