import { test } from "node:test";
import assert from "node:assert/strict";
import { TimerClient } from "../engine/timer-client.ts";
import { INITIAL_SNAPSHOT } from "../engine/types.ts";

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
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
  storage.set("test", JSON.stringify(checkpoint));
  const client = new TimerClient({ storageKey: "test", serverTimeUrl: "/api/time" });
  assert.deepEqual(worker.sent[0].checkpoint, checkpoint);
  assert.equal(worker.sent[0].serverTimeUrl, "/api/time");
  worker.emit({ type: "checkpoint", checkpoint });
  assert.deepEqual(JSON.parse(storage.get("test")), checkpoint);
  client.destroy();
});

test("client lifecycle sync and cleanup remove listeners", () => {
  const client = new TimerClient({ storageKey: "lifecycle" });
  window.dispatchEvent(new Event("pageshow"));
  assert.equal(worker.sent.at(-1).type, "sync");
  const count = worker.sent.length;
  client.destroy();
  window.dispatchEvent(new Event("online"));
  assert.equal(worker.sent.length, count);
  assert.equal(worker.terminated, true);
});

test("client invalid persisted data starts without restore", () => {
  storage.set("bad", '{"version":2,"timer":{}}');
  const client = new TimerClient({ storageKey: "bad" });
  assert.equal(worker.sent[0].checkpoint, undefined);
  client.destroy();
});

test("worker failure terminates and exposes failed connection", () => {
  const client = new TimerClient({ storageKey: "fail" });
  worker.onerror({ message: "test failure" });
  assert.equal(client.getSnapshot().connection, "failed");
  assert.equal(worker.terminated, true);
  assert.throws(() => client.send({ type: "start" }));
  client.destroy();
});
