import { test } from "node:test";
import assert from "node:assert/strict";
import { TimerClient } from "../engine/timer-client.ts";
import { INITIAL_SNAPSHOT } from "../engine/types.ts";

const values = new Map();
const storage = {
  get length() { return values.size; },
  key: index => [...values.keys()][index] ?? null,
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key),
};
globalThis.document = new EventTarget();
document.visibilityState = "visible";
globalThis.window = new EventTarget();
let worker;
class FakeWorker {
  sent = [];
  terminated = false;
  constructor() { worker = this; }
  postMessage(message) { this.sent.push(message); }
  terminate() { this.terminated = true; }
  emit(data) { this.onmessage({ data }); }
}
globalThis.Worker = FakeWorker;

test("client bootstraps with validated saved session and persists checkpoints", () => {
  const checkpoint = { version: 2, timer: INITIAL_SNAPSHOT, serverTime: null };
  storage.setItem("test", JSON.stringify(checkpoint));
  const client = new TimerClient({ storage, storageKey: "test", serverTimeUrl: "/api/time" });
  assert.deepEqual(worker.sent[0].checkpoint, checkpoint);
  assert.equal(worker.sent[0].serverTimeUrl, "/api/time");
  worker.emit({ type: "checkpoint", checkpoint });
  assert.deepEqual(JSON.parse(storage.getItem("test")), checkpoint);
  client.destroy();
});

test("client lifecycle sync and cleanup remove listeners", () => {
  const client = new TimerClient({ storage, storageKey: "lifecycle" });
  window.dispatchEvent(new Event("pageshow"));
  assert.equal(worker.sent.at(-1).type, "sync");
  const count = worker.sent.length;
  client.destroy();
  window.dispatchEvent(new Event("online"));
  assert.equal(worker.sent.length, count);
  assert.equal(worker.terminated, true);
});

test("client invalid persisted data starts without restore", () => {
  storage.setItem("bad", '{"version":2,"timer":{}}');
  const client = new TimerClient({ storage, storageKey: "bad" });
  assert.equal(worker.sent[0].checkpoint, undefined);
  client.destroy();
});

test("worker failure terminates and exposes failed connection", () => {
  const client = new TimerClient({ storage, storageKey: "fail" });
  worker.onerror({ message: "test failure" });
  assert.equal(client.getSnapshot().connection, "failed");
  assert.equal(worker.terminated, true);
  assert.throws(() => client.send({ type: "start" }));
  client.destroy();
});

test("client bootstraps from an explicit checkpoint and queues async persistence", async () => {
  const checkpoint = { version: 2, timer: INITIAL_SNAPSHOT, serverTime: null };
  const persisted = [];
  const client = new TimerClient({
    initialCheckpoint: checkpoint,
    persistCheckpoint: async value => { persisted.push(value); },
  });
  assert.deepEqual(worker.sent[0].checkpoint, checkpoint);

  const nextCheckpoint = {
    ...checkpoint,
    timer: { ...INITIAL_SNAPSHOT, status: "paused", sessionId: "account-session" },
  };
  worker.emit({ type: "checkpoint", checkpoint: nextCheckpoint });
  await client.flushCheckpoints();
  assert.deepEqual(persisted, [nextCheckpoint]);
  client.destroy();
});

test("an explicit null checkpoint does not fall back to guest storage", () => {
  const checkpoint = { version: 2, timer: INITIAL_SNAPSHOT, serverTime: null };
  storage.setItem("guest-checkpoint", JSON.stringify(checkpoint));
  const client = new TimerClient({
    storage,
    storageKey: "guest-checkpoint",
    initialCheckpoint: null,
  });
  assert.equal(worker.sent[0].checkpoint, undefined);
  client.destroy();
});
