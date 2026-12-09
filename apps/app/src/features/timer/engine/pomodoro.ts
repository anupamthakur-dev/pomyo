import { TimerRuntime } from "./timer-runtime";
import type { Completion, SessionRecord, TimerCommand } from "./types";
import type { TimerCheckpoint } from "./checkpoint";

export const durations = {
  focus: 1500,
  shortBreak: 300,
  longBreak: 900,
} as const;
export type Phase = keyof typeof durations;
export type TimerPreferences = {
  durations: Record<Phase, number>;
  flow: boolean;
};
export function validSeconds(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 86400;
}
export function validPrefs(p: unknown): p is TimerPreferences {
  const value = p as Partial<TimerPreferences> | null;
  return (
    !!value &&
    typeof value.flow === "boolean" &&
    Object.keys(durations).every((key) =>
      validSeconds(value.durations?.[key as Phase]),
    )
  );
}
export type PomodoroCommand =
  | { type: "preferences"; revision: number; prefs: TimerPreferences }
  | { type: "set-once"; seconds: number }
  | { type: "end-todo-focus"; sessionId: string; todoId: string }
  | { type: "choose-todo"; id: string | null }
  | { type: "ack-history"; id: string; completedTodo?: boolean }
  | { type: "select-phase"; phase: Phase }
  | { type: "set-flow"; enabled: boolean }
  | { type: "cancel-flow" };

export interface PomodoroState {
  revision?: number;
  override?: number;
  nextTodo?: string | null;
  sessionTodo?: string | null;
  phase: Phase;
  completedFocus: number;
  flow: boolean;
  bufferSeconds: number;
  sessionStartedAt?: number;
  sessionRecovered?: boolean;
}

export function isPhase(value: unknown): value is Phase {
  return value === "focus" || value === "shortBreak" || value === "longBreak";
}

export class PomodoroController {
  private runtime: TimerRuntime;
  state: PomodoroState;
  private lengths: Record<Phase, number> = durations;
  pending: SessionRecord[] = [];
  private deadline = 0;
  private wallDeadline = 0;

  constructor(runtime: TimerRuntime, checkpoint?: TimerCheckpoint) {
    this.runtime = runtime;
    const timer = runtime.core.getSnapshot();
    const saved = checkpoint?.pomodoro;
    const fallback = timer.mode === "focus" ? "focus" : "shortBreak";
    this.pending = Array.isArray(checkpoint?.pending)
      ? checkpoint.pending.filter((e) => e && typeof e.sessionId === "string")
      : [];
    this.state = {
      revision: -1,
      override: validSeconds(saved?.override) ? saved.override : undefined,
      nextTodo: typeof saved?.nextTodo === "string" ? saved.nextTodo : null,
      sessionTodo:
        typeof saved?.sessionTodo === "string" ? saved.sessionTodo : null,
      phase:
        saved &&
        isPhase(saved.phase) &&
        (saved.phase === "focus") === (timer.mode === "focus")
          ? saved.phase
          : fallback,
      completedFocus:
        saved &&
        Number.isSafeInteger(saved.completedFocus) &&
        saved.completedFocus >= 0
          ? saved.completedFocus
          : 0,
      flow: saved?.flow === true,
      bufferSeconds: 0,
      sessionStartedAt: Number.isFinite(saved?.sessionStartedAt)
        ? saved?.sessionStartedAt
        : undefined,

      sessionRecovered:
        saved?.sessionRecovered === true || timer.status === "recovery",
    };
    if (!timer.durationMs) this.configure(this.state.phase);
  }

  private configure(phase: Phase, settled = false) {
    this.state.phase = phase;

    const command = {
      type: "configure" as const,
      mode: phase === "focus" ? ("focus" as const) : ("break" as const),
      durationSeconds: this.state.override ?? this.lengths[phase],
    };

    if (settled) {
      this.runtime.dispatchSettled(command);
    } else {
      this.runtime.dispatch(command);
    }
  }

  private cancel() {
    this.deadline = 0;
    this.state.bufferSeconds = 0;
  }

  complete(event: Completion) {
    const timer = this.runtime.core.getSnapshot();

    if (timer.sessionId !== event.sessionId || timer.status !== "completed") {
      return;
    }

    const completedAt = Date.now();
    const recovered = this.state.sessionRecovered || event.recovered === true;

    this.pending.push({
      sessionId: event.sessionId,
      mode: event.mode,
      phase: this.state.phase,
      status: "completed",
      durationMs: event.durationMs,
      elapsedMs: event.durationMs,
      startedAt: this.state.sessionStartedAt ?? completedAt - event.durationMs,
      completedAt,
      todoId: event.mode === "focus" ? (this.state.sessionTodo ?? null) : null,
      recovered,
    });

    this.state.sessionTodo = null;
    this.state.sessionStartedAt = undefined;
    this.state.sessionRecovered = false;
    this.state.override = undefined;

    if (event.mode === "focus") {
      this.state.completedFocus++;
    }

    const next =
      event.mode === "break"
        ? "focus"
        : this.state.completedFocus % 4 === 0
          ? "longBreak"
          : "shortBreak";

    this.configure(next);

    if (this.state.flow && !recovered) {
      this.deadline = performance.now() + 5000;
      this.wallDeadline = Date.now() + 5000;
      this.state.bufferSeconds = 5;
    }
  }

  updateBuffer() {
    if (!this.deadline) return;
    const left = this.deadline - performance.now();
    const wallLeft = this.wallDeadline - Date.now();
    if (Math.abs(wallLeft - left) > 2000 || left < -2000) {
      this.cancel();
      return;
    }
    if (left <= 0) {
      this.cancel();
      this.command({ type: "start" });
    } else {
      this.state.bufferSeconds = Math.ceil(left / 1000);
    }
  }

  command(command: TimerCommand | PomodoroCommand): Completion | null {
    const status = this.runtime.core.getSnapshot().status;
    switch (command.type) {
      case "preferences":
        if (
          !validPrefs(command.prefs) ||
          command.revision <= (this.state.revision ?? -1)
        )
          return null;
        this.lengths = { ...command.prefs.durations };
        this.state.revision = command.revision;
        this.state.flow = command.prefs.flow;
        if (!this.state.flow) this.cancel();
        if (status === "idle") this.configure(this.state.phase);
        return null;
      case "set-once":
        if (status === "idle" && validSeconds(command.seconds)) {
          this.state.override = command.seconds;
          this.configure(this.state.phase);
        }
        return null;
      case "end-todo-focus": {
        const snapshot = this.runtime.core.getSnapshot();
        if (
          snapshot.sessionId !== command.sessionId ||
          snapshot.mode !== "focus" ||
          this.state.sessionTodo !== command.todoId ||
          (status !== "running" && status !== "paused")
        )
          return null;
        if (status === "running") {
          const completion = this.runtime.tick();
          if (completion) return completion;
          if (this.runtime.core.getSnapshot().status !== "running") return null;
        }
        if (this.state.nextTodo === command.todoId) this.state.nextTodo = null;
        return this.command({ type: "reset" });
      }
      case "choose-todo":
        this.state.nextTodo = command.id;
        return null;
      case "ack-history": {
        const completedEvent = this.pending.find(
          (event) => event.sessionId === command.id,
        );

        if (
          command.completedTodo &&
          completedEvent?.todoId &&
          this.state.nextTodo === completedEvent.todoId
        ) {
          this.state.nextTodo = null;
        }

        this.pending = this.pending.filter(
          (event) => event.sessionId !== command.id,
        );

        return null;
      }
      case "start":
        if (status === "idle") {
          this.cancel();

          this.state.sessionTodo =
            this.state.phase === "focus" ? this.state.nextTodo : null;

          this.state.sessionStartedAt = Date.now();
          this.state.sessionRecovered = false;
          this.state.override = undefined;
        }

        return this.runtime.dispatch(command);

      case "reset": {
        // Settle the timer before deciding whether this was an interruption.
        const completion = this.runtime.tick();

        // If it reached zero, natural completion wins over the reset.
        if (completion) return completion;

        const timer = this.runtime.core.getSnapshot();

        if (
          timer.sessionId &&
          (timer.status === "running" ||
            timer.status === "paused" ||
            timer.status === "recovery")
        ) {
          const completedAt = Date.now();
          const elapsedMs = Math.max(
            0,
            Math.min(timer.durationMs, timer.durationMs - timer.remainingMs),
          );

          this.pending.push({
            sessionId: timer.sessionId,
            mode: timer.mode,
            phase: this.state.phase,
            status: "interrupted",
            durationMs: timer.durationMs,
            elapsedMs,
            startedAt: this.state.sessionStartedAt ?? completedAt - elapsedMs,
            completedAt,
            todoId:
              timer.mode === "focus" ? (this.state.sessionTodo ?? null) : null,
            interruptionReason: this.state.sessionRecovered
              ? "recovery-reset"
              : "manual-reset",
            recovered: this.state.sessionRecovered === true,
          });
        }

        this.cancel();
        this.state.override = undefined;
        this.state.sessionTodo = null;
        this.state.sessionStartedAt = undefined;
        this.state.sessionRecovered = false;

        this.configure(this.state.phase, true);
        return null;
      }
      case "set-flow":
        this.state.flow = command.enabled;
        if (!command.enabled) this.cancel();
        return null;
      case "cancel-flow":
        this.cancel();
        return null;
      case "select-phase":
        if (status === "idle" || status === "completed") {
          this.cancel();
          this.state.override = undefined;
          this.configure(command.phase);
        }
        return null;
      default:
        if (command.type !== "sync") this.cancel();
        if (command.type === "configure") {
          if (command.mode === "focus") this.state.phase = "focus";
          else if (this.state.phase === "focus")
            this.state.phase = "shortBreak";
        }
        return this.runtime.dispatch(command);
    }
  }
}
