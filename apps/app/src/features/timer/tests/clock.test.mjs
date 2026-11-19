import { test } from "node:test";
import assert from "node:assert/strict";
import { TimerRuntime } from "../engine/timer-runtime.ts";
import { serverBounds } from "../engine/clock-policy.ts";
import { isCheckpoint } from "../engine/checkpoint.ts";

function fixture() {
  let mono = 0;
  let wall = 100000;
  const runtime = new TimerRuntime(() => ({ monotonicMs: mono, wallMs: wall }), () => "session");
  runtime.dispatch({ type: "configure", mode: "focus", durationSeconds: 60 });
  runtime.dispatch({ type: "start" });
  return { runtime, move: (m, w = m) => { mono += m; wall += w; } };
}

test("ordinary delayed callback uses monotonic elapsed time", () => {
  const { runtime, move } = fixture();
  move(5000);
  runtime.tick();
  assert.equal(runtime.core.getSnapshot().remainingMs, 55000);
});

test("forward and backward device-clock jumps leave live countdown running", () => {
  for (const delta of [3600000, -3600000]) {
    const { runtime, move } = fixture();
    move(1000);
    runtime.tick();
    move(1000, delta);
    assert.equal(runtime.tick(), null);
    assert.equal(runtime.core.getSnapshot().status, "running");
    assert.equal(runtime.core.getSnapshot().remainingMs, 58000);
  }
});

test("a late callback catches up and emits completion once", () => {
  const { runtime, move } = fixture();
  move(45000);
  assert.equal(runtime.tick(), null);
  assert.equal(runtime.core.getSnapshot().remainingMs, 15000);
  move(90000);
  assert.equal(runtime.tick().sessionId, "session");
  assert.equal(runtime.tick(), null);
});

function restart(previous) {
  return new TimerRuntime(() => ({ monotonicMs: 0 }), () => "new", previous.checkpoint());
}

test("manual recovery preserves checkpoint and requires an explicit resume", () => {
  const { runtime: previous } = fixture();
  const runtime = restart(previous);
  runtime.dispatch({ type: "accept-recovery" });
  assert.equal(runtime.core.getSnapshot().status, "paused");
  runtime.dispatch({ type: "resume" });
  assert.equal(runtime.core.getSnapshot().status, "running");
});

test("server reconciliation completes only when even the upper remainder bound expired", () => {
  const { runtime: previous } = fixture();
  previous.acceptServerTime({ earliestMs: 1000000, latestMs: 1000100 });
  const runtime = restart(previous);
  const completion = runtime.acceptServerTime({ earliestMs: 1120000, latestMs: 1120100 });
  assert.equal(completion.sessionId, "session");
  assert.equal(runtime.acceptServerTime({ earliestMs: 1120000, latestMs: 1120100 }), null);
});

test("server reconciliation of unfinished session pauses at conservative upper bound", () => {
  const { runtime: previous } = fixture();
  previous.acceptServerTime({ earliestMs: 1000000, latestMs: 1000100 });
  const runtime = restart(previous);
  runtime.acceptServerTime({ earliestMs: 1010000, latestMs: 1010100 });
  assert.equal(runtime.core.getSnapshot().status, "paused");
  assert.equal(runtime.core.getSnapshot().remainingMs, 50100);
});

test("uncertainty crossing completion stays in recovery", () => {
  const { runtime: previous } = fixture();
  previous.acceptServerTime({ earliestMs: 1000000, latestMs: 1000100 });
  const runtime = restart(previous);
  assert.equal(runtime.acceptServerTime({ earliestMs: 1060000, latestMs: 1060100 }), null);
  assert.equal(runtime.core.getSnapshot().status, "recovery");
});

test("running checkpoint restores in recovery and paused checkpoint retains exact time", () => {
  const { runtime } = fixture();
  const checkpoint = runtime.checkpoint();
  assert.ok(isCheckpoint(checkpoint));
  const restored = new TimerRuntime(() => ({ monotonicMs: 0, wallMs: 1 }), () => "new", checkpoint);
  assert.equal(restored.core.getSnapshot().status, "recovery");
  runtime.dispatch({ type: "pause" });
  const paused = new TimerRuntime(() => ({ monotonicMs: 0, wallMs: 1 }), () => "new", runtime.checkpoint());
  assert.equal(paused.core.getSnapshot().status, "paused");
});

test("server bounds reject slow and backward requests and ignore wall-clock edits", () => {
  const sent = { monotonicMs: 100, wallMs: 100 };
  assert.deepEqual(serverBounds(1000000, sent, { monotonicMs: 200, wallMs: 200 }),
    { earliestMs: 1000000, latestMs: 1000100 });
  assert.equal(serverBounds(1000000, sent, { monotonicMs: 4000, wallMs: 4000 }), null);
  assert.equal(serverBounds(1000000, sent, { monotonicMs: 50, wallMs: 50 }), null);
  assert.deepEqual(serverBounds(1000000, sent, { monotonicMs: 200, wallMs: 99999 }),
    { earliestMs: 1000000, latestMs: 1000100 });
});

test("expired server anchor is not persisted as trusted time", () => {
  const { runtime, move } = fixture();
  runtime.acceptServerTime({ earliestMs: 1000000, latestMs: 1000100 });
  for (let i = 0; i < 61; i++) { move(1000); runtime.tick(); }
  assert.equal(runtime.checkpoint().serverTime, null);
});

test("repeated checkpoints during recovery preserve original recovery anchor", () => {
  const { runtime: previous } = fixture();
  previous.acceptServerTime({ earliestMs: 1000000, latestMs: 1000100 });
  const runtime = restart(previous);
  const original = runtime.checkpoint();
  runtime.tick();
  assert.deepEqual(runtime.checkpoint(), original);
});

test("bad persisted state is rejected", () => {
  assert.equal(isCheckpoint({ version: 1 }), false);
  const { runtime } = fixture();
  assert.equal(isCheckpoint({ ...runtime.checkpoint(), timer: {
    ...runtime.core.getSnapshot(), remainingMs: -1,
  } }), false);
});
