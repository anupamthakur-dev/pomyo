import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import {
  AuthenticatedPersistence,
  CheckpointRepository,
  OutboxRepository,
  PreferencesRepository,
  SessionRepository,
  TodoRepository,
  deletePomyoDatabase,
  openPomyoDatabase,
  runInTransaction,
  POMYO_STORES,
} from "../index.ts";

let sequence = 0;
async function createDatabase() {
  const name = `pomyo-test-${++sequence}`;
  const database = await openPomyoDatabase({ name });
  return {
    database,
    async close() {
      database.close();
      await deletePomyoDatabase(name);
    },
  };
}

function todo(userId, id, title = id) {
  return {
    userId,
    id,
    title,
    estimate: 2,
    createdAt: 100,
    updatedAt: 100,
    completion: null,
  };
}

function session(userId, sessionId, todoId = "todo-1") {
  return {
    userId,
    sessionId,
    mode: "focus",
    phase: "focus",
    status: "completed",
    durationMs: 1_500_000,
    elapsedMs: 1_500_000,
    startedAt: 100,
    completedAt: 200,
    todoId,
    recovered: false,
  };
}

test("database creates the versioned stores and closes cleanly", async () => {
  const { database, close } = await createDatabase();
  try {
    for (const store of Object.values(POMYO_STORES)) {
      assert.equal(database.objectStoreNames.contains(store), true, `${store} exists`);
    }
    assert.equal(database.version, 1);
  } finally {
    await close();
  }
});

test("Todo and session repositories isolate records by user", async () => {
  const { database, close } = await createDatabase();
  try {
    const todos = new TodoRepository(database);
    const sessions = new SessionRepository(database);

    await todos.put(todo("user-a", "todo-1"));
    await todos.put(todo("user-b", "todo-1", "Another user's task"));
    assert.equal((await todos.get("user-a", "todo-1")).title, "todo-1");
    assert.equal((await todos.get("user-b", "todo-1")).title, "Another user's task");
    assert.equal((await todos.list("user-a")).length, 1);

    await sessions.put(session("user-a", "session-1"));
    await sessions.put(session("user-b", "session-1"));
    await sessions.put({ ...session("user-a", "session-1"), elapsedMs: 900_000 });
    assert.equal((await sessions.list("user-a")).length, 1);
    assert.equal((await sessions.get("user-a", "session-1")).elapsedMs, 900_000);
    assert.equal((await sessions.listForTodo("user-a", "todo-1")).length, 1);
  } finally {
    await close();
  }
});

test("preferences and timer checkpoints are account-scoped", async () => {
  const { database, close } = await createDatabase();
  try {
    const preferences = new PreferencesRepository(database);
    const checkpoints = new CheckpointRepository(database);
    const value = {
      timer: { durations: { focus: 1500, shortBreak: 300, longBreak: 900 }, flow: false },
      sound: { muted: false, volume: 0.5, cue: "soft" },
    };
    await preferences.put({ userId: "user-a", preferences: value, updatedAt: 10 });
    assert.deepEqual((await preferences.get("user-a")).preferences, value);
    assert.equal(await preferences.get("user-b"), undefined);

    const checkpoint = {
      version: 2,
      timer: {
        sessionId: null,
        mode: "focus",
        status: "idle",
        durationMs: 0,
        remainingMs: 0,
        remainingSeconds: 0,
      },
      serverTime: null,
    };
    await checkpoints.put({
      userId: "user-a",
      checkpointId: "active-timer",
      checkpoint,
      updatedAt: 11,
    });
    assert.equal((await checkpoints.get("user-a")).checkpoint.version, 2);
    assert.equal(await checkpoints.get("user-b"), undefined);
    assert.equal(await checkpoints.delete("user-a"), undefined);
    assert.equal(await checkpoints.get("user-a"), undefined);
  } finally {
    await close();
  }
});


test("authenticated persistence reads and writes only its account checkpoint", async () => {
  const { database, close } = await createDatabase();
  try {
    const checkpointA = {
      version: 2,
      timer: {
        sessionId: "session-a",
        mode: "focus",
        status: "paused",
        durationMs: 1_500_000,
        remainingMs: 900_000,
        remainingSeconds: 900,
      },
      serverTime: null,
    };
    const checkpointB = {
      ...checkpointA,
      timer: { ...checkpointA.timer, sessionId: "session-b" },
    };
    const accountA = new AuthenticatedPersistence(database, "user-a");
    const accountB = new AuthenticatedPersistence(database, "user-b");

    await accountA.putTimerCheckpoint(checkpointA, "active-timer:tab-a");
    await accountB.putTimerCheckpoint(checkpointB, "active-timer:tab-b");

    assert.equal(
      (await accountA.getTimerCheckpoint("active-timer:tab-a")).checkpoint.timer.sessionId,
      "session-a",
    );
    assert.equal(
      (await accountB.getTimerCheckpoint("active-timer:tab-b")).checkpoint.timer.sessionId,
      "session-b",
    );
    assert.equal(await accountA.getTimerCheckpoint("active-timer:tab-b"), undefined);
    assert.equal(await accountB.getTimerCheckpoint("active-timer:tab-a"), undefined);
  } finally {
    await close();
  }
});

test("outbox enqueue is idempotent and claims mutations with a lease", async () => {
  const { database, close } = await createDatabase();
  try {
    const outbox = new OutboxRepository(database);
    const input = {
      id: "mutation-1",
      userId: "user-a",
      idempotencyKey: "todo:todo-1:change-1",
      entity: "todo",
      operation: "upsert",
      recordId: "todo-1",
      payload: todo("user-a", "todo-1"),
      createdAt: 100,
      nextAttemptAt: 100,
    };
    const first = await outbox.enqueue(input);
    const duplicate = await outbox.enqueue({ ...input, id: "duplicate-id" });
    assert.equal(first.id, duplicate.id);
    assert.equal((await outbox.list("user-a")).length, 1);

    const claimed = await outbox.claimBatch("user-a", { now: 100, leaseMs: 5000 });
    assert.equal(claimed.length, 1);
    assert.equal(claimed[0].status, "processing");
    assert.equal((await outbox.claimBatch("user-a", { now: 200 })).length, 0);
    assert.equal((await outbox.claimBatch("user-a", { now: 5100 })).length, 1);

    assert.equal(await outbox.acknowledge("user-b", "mutation-1"), false);
    assert.equal(await outbox.retry("user-a", "mutation-1", {
      nextAttemptAt: 9000,
      lastError: "network unavailable",
    }), true);
    const pending = await outbox.list("user-a");
    assert.equal(pending[0].status, "pending");
    assert.equal(pending[0].attempts, 1);
    assert.equal(pending[0].lastError, "network unavailable");
    assert.equal(await outbox.acknowledge("user-a", "mutation-1"), true);
    assert.equal((await outbox.list("user-a")).length, 0);
  } finally {
    await close();
  }
});

test("a failed transaction rolls back all writes", async () => {
  const { database, close } = await createDatabase();
  try {
    await assert.rejects(
      runInTransaction(database, "todos", "readwrite", async (tx) => {
        const store = tx.objectStore("todos");
        await new Promise((resolve, reject) => {
          const request = store.put(todo("user-a", "will-rollback"));
          request.onsuccess = resolve;
          request.onerror = () => reject(request.error);
        });
        throw new Error("abort this unit of work");
      }),
      /abort this unit of work/,
    );
    const todos = new TodoRepository(database);
    assert.equal(await todos.get("user-a", "will-rollback"), undefined);
  } finally {
    await close();
  }
});

test("repositories reject missing user scope", async () => {
  const { database, close } = await createDatabase();
  try {
    const todos = new TodoRepository(database);
    await assert.rejects(todos.list(" "), /valid user ID/);
  } finally {
    await close();
  }
});
