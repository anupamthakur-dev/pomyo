import {
  INITIAL_SNAPSHOT,
  type Completion,
  type TimerCommand,
  type TimerSnapshot,
} from "./types";

export interface TimerClock {
  now(): number;
  createSessionId(): string;
}

/** Pure state transitions. All internal time values are milliseconds. */
export class TimerCore {
  private state: TimerSnapshot = INITIAL_SNAPSHOT;
  private deadline: number | null = null;
  private readonly clock: TimerClock;

  constructor(clock: TimerClock) {
    this.clock = clock;
  }

  getSnapshot(): TimerSnapshot {
    return this.state;
  }

  /** Returns one completion when a running session crosses its deadline. */
  advance(): Completion | null {
    if (this.state.status !== "running" || this.deadline === null) return null;
    const remainingMs = Math.max(0, this.deadline - this.clock.now());
    this.update({ remainingMs });
    if (remainingMs > 0) return null;

    this.deadline = null;
    this.update({ status: "completed" });
    return {
      sessionId: this.state.sessionId!,
      mode: this.state.mode,
      durationMs: this.state.durationMs,
    };
  }

  restore(snapshot: TimerSnapshot): void {
    this.deadline = null;
    this.update({
      ...snapshot,
      status: snapshot.status === "running" ? "recovery" : snapshot.status,
    });
  }

  reconcile(remainingMs: number): Completion | null {
    if (this.state.status !== "recovery") return null;
    this.update({
      remainingMs: Math.max(0, Math.min(this.state.remainingMs, remainingMs)),
    });
    if (this.state.remainingMs > 0) {
      this.update({ status: "paused" });
      return null;
    }
    this.update({ status: "completed" });
    return {
      recovered: true,
      sessionId: this.state.sessionId!,
      mode: this.state.mode,
      durationMs: this.state.durationMs,
    };
  }

  dispatch(command: TimerCommand): Completion | null {
    if (
      command.type === "configure" &&
      (!Number.isFinite(command.durationSeconds) ||
        command.durationSeconds <= 0 ||
        command.durationSeconds > 86400)
    ) {
      throw new RangeError(
        "Duration must be greater than 0 and at most 86400 seconds.",
      );
    }
    // Settle an expired session before applying a queued user command.
    const completion = this.advance();

    switch (command.type) {
      case "configure":
        if (
          !Number.isFinite(command.durationSeconds) ||
          command.durationSeconds <= 0 ||
          command.durationSeconds > 86400
        ) {
          throw new RangeError(
            "Duration must be greater than 0 and at most 86400 seconds.",
          );
        }
        this.deadline = null;
        this.update({
          sessionId: null,
          mode: command.mode,
          status: "idle",
          durationMs: command.durationSeconds * 1000,
          remainingMs: command.durationSeconds * 1000,
        });
        break;
      case "start":
        if (this.state.status !== "idle" || this.state.durationMs <= 0) break;
        this.deadline = this.clock.now() + this.state.remainingMs;
        this.update({
          sessionId: this.clock.createSessionId(),
          status: "running",
        });
        break;
      case "pause":
        if (this.state.status !== "running") break;
        this.deadline = null;
        this.update({ status: "paused" });
        break;
      case "resume":
        if (this.state.status !== "paused") break;
        this.deadline = this.clock.now() + this.state.remainingMs;
        this.update({ status: "running" });
        break;
      case "reset":
        this.deadline = null;
        this.update({
          sessionId: null,
          status: "idle",
          remainingMs: this.state.durationMs,
        });
        break;
      case "accept-recovery":
        if (this.state.status === "recovery") {
          this.update({ status: "paused" });
        }
        break;
      case "sync":
        break;
    }
    return completion;
  }

  private update(patch: Partial<TimerSnapshot>): void {
    const next = { ...this.state, ...patch };
    next.remainingSeconds = Math.ceil(next.remainingMs / 1000);
    this.state = Object.freeze(next);
  }
}
