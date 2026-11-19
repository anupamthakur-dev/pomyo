import test from "node:test";
import assert from "node:assert/strict";
import { TimerRuntime } from "../engine/timer-runtime.ts";
import { PomodoroController } from "../engine/pomodoro.ts";

test("four focus sessions lead to a long break and Flow can be cancelled", () => {
  let now = 0;
  const runtime = new TimerRuntime(() => ({ monotonicMs: now }), () => String(now));
  const controller = new PomodoroController(runtime);
  controller.command({ type: "set-flow", enabled: true });
  for (let i = 1; i <= 4; i++) {
    controller.command({ type: "start" });
    now += 1500000;
    controller.complete(runtime.tick());
    assert.equal(controller.state.phase, i === 4 ? "longBreak" : "shortBreak");
    assert.equal(controller.state.bufferSeconds, 5);
    controller.command({ type: "cancel-flow" });
    assert.equal(controller.state.bufferSeconds, 0);
    controller.command({ type: "start" });
    now += runtime.core.getSnapshot().durationMs;
    controller.complete(runtime.tick());
    assert.equal(controller.state.phase, "focus");
  }
});

test("preferences, one-off duration and captured todo survive phase transitions", () => {
  let now = 0;
  const runtime = new TimerRuntime(() => ({ monotonicMs: now }), () => "session-A");
  const ctrl = new PomodoroController(runtime);
  const prefs = { durations: { focus: 2400, shortBreak: 480, longBreak: 900 }, flow: true };
  ctrl.command({ type: "preferences", revision: 1, prefs });
  assert.equal(runtime.core.getSnapshot().remainingSeconds, 2400);
  ctrl.command({ type: "choose-todo", id: "A" });
  ctrl.command({ type: "set-once", seconds: 60 });
  ctrl.command({ type: "start" });
  ctrl.command({ type: "choose-todo", id: "B" });
  now = 10000;
  ctrl.command({ type: "pause" });
  ctrl.command({ type: "preferences", revision: 2, prefs });
  assert.equal(runtime.core.getSnapshot().remainingSeconds, 50);
  ctrl.command({ type: "resume" });
  now += 50000;
  ctrl.complete(runtime.tick());
  assert.equal(ctrl.pending[0].todoId, "A");
  assert.equal(ctrl.pending[0].durationMs, 60000);
  assert.equal(runtime.core.getSnapshot().remainingSeconds, 480);
  ctrl.command({ type: "preferences", revision: 3, prefs: { ...prefs, flow: false } });
  assert.equal(ctrl.state.bufferSeconds, 0);
  ctrl.command({ type: "select-phase", phase: "focus" });
  assert.equal(runtime.core.getSnapshot().remainingSeconds, 2400);
});
