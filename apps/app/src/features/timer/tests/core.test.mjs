import { test } from "node:test";
import assert from "node:assert/strict";
import { TimerCore } from "../engine/timer-core.ts";
import { isTimerCommand } from "../engine/types.ts";

function fixture() {
  let now = 0;
  let ids = 0;
  const core = new TimerCore({ now: () => now, createSessionId: () => String(++ids) });
  core.dispatch({ type: "configure", mode: "focus", durationSeconds: 10 });
  return { core, advance: ms => { now += ms; } };
}

test("late wake-up calculates time from deadline and completes once", () => {
  const { core, advance } = fixture();
  core.dispatch({ type: "start" });
  advance(4300);
  core.advance();
  assert.equal(core.getSnapshot().remainingMs, 5700);
  assert.equal(core.getSnapshot().remainingSeconds, 6);
  advance(20000);
  assert.equal(core.advance().sessionId, "1");
  assert.equal(core.advance(), null);
  assert.equal(core.getSnapshot().remainingSeconds, 0);
});

test("pause captures exact remaining time and resume excludes paused time", () => {
  const { core, advance } = fixture();
  core.dispatch({ type: "start" });
  advance(1250);
  core.dispatch({ type: "pause" });
  advance(90000);
  core.dispatch({ type: "resume" });
  assert.equal(core.getSnapshot().remainingMs, 8750);
  advance(8750);
  assert.ok(core.advance());
});

test("repeated and invalid transitions do not restart a session", () => {
  const { core, advance } = fixture();
  core.dispatch({ type: "pause" });
  core.dispatch({ type: "resume" });
  assert.equal(core.getSnapshot().status, "idle");
  core.dispatch({ type: "start" });
  advance(2000);
  core.dispatch({ type: "start" });
  assert.equal(core.getSnapshot().sessionId, "1");
  assert.equal(core.getSnapshot().remainingMs, 8000);
});

test("pause at the deadline completes instead", () => {
  const { core, advance } = fixture();
  core.dispatch({ type: "start" });
  advance(10000);
  assert.ok(core.dispatch({ type: "pause" }));
  assert.equal(core.getSnapshot().status, "completed");
});

test("configure replaces the active session and reset creates a fresh idle session", () => {
  const { core, advance } = fixture();
  core.dispatch({ type: "start" });
  advance(2000);
  core.dispatch({ type: "configure", mode: "break", durationSeconds: 5 });
  assert.equal(core.getSnapshot().remainingMs, 5000);
  assert.equal(core.getSnapshot().status, "idle");
  core.dispatch({ type: "start" });
  core.dispatch({ type: "reset" });
  assert.equal(core.getSnapshot().sessionId, null);
  assert.equal(core.getSnapshot().remainingMs, 5000);
});

test("runtime validation rejects malformed and unsafe durations", () => {
  for (const durationSeconds of [0, -1, Infinity, NaN, 86401, "25"]) {
    assert.equal(isTimerCommand({ type: "configure", mode: "focus", durationSeconds }), false);
  }
  assert.equal(isTimerCommand({ type: "configure", mode: "focus", durationSeconds: 25 }), true);
  assert.equal(isTimerCommand({ type: "unknown" }), false);
});

test("invalid core configuration preserves current session", () => {
  const { core } = fixture();
  assert.throws(() => core.dispatch({ type: "configure", mode: "focus", durationSeconds: -1 }));
  assert.equal(core.getSnapshot().durationMs, 10000);
});

test("snapshot reads remain stable between updates", () => {
  const { core } = fixture();
  assert.equal(core.getSnapshot(), core.getSnapshot());
  assert.ok(Object.isFrozen(core.getSnapshot()));
});
