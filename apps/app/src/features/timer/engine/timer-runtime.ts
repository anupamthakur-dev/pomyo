import { TimerCore } from "./timer-core";
import { CLOCK_POLICY, type ClockSample, type ServerTimeBounds } from "./clock-policy";
import type { TimerCheckpoint } from "./checkpoint";
import type { Completion, TimerCommand } from "./types";

/** Worker-level clock sampling, checkpoint recovery. */
export class TimerRuntime {
  readonly core: TimerCore;
  private previous: ClockSample;
  private serverAnchor: { bounds: ServerTimeBounds; monotonicMs: number } | null = null;
  private recoveryPoint: TimerCheckpoint | null = null;
  private readonly sample: () => ClockSample
  revision = 0;

  constructor(
    sample: () => ClockSample,
    createSessionId: () => string,
    checkpoint?: TimerCheckpoint,
  ) {
    this.sample = sample;
    this.previous = sample();
    this.core = new TimerCore({ now: () => this.previous.monotonicMs, createSessionId });
    if (checkpoint) {
      this.core.restore(checkpoint.timer);
      if (this.core.getSnapshot().status === "recovery") this.recoveryPoint = checkpoint;
    }
  }

  tick(): Completion | null {
    this.previous = this.sample();
    return this.core.advance();
  }

  dispatch(command: TimerCommand): Completion | null {
  const completion = this.tick();
  return completion ?? this.dispatchSettled(command);
}

dispatchSettled(command: TimerCommand): Completion | null {
  const result = this.core.dispatch(command);

  if (command.type !== "sync") {
    this.revision++;
    if (this.core.getSnapshot().status !== "recovery") {
      this.recoveryPoint = null;
    }
  }

  return result;
}

  checkpoint(): TimerCheckpoint {
    if (this.recoveryPoint && this.core.getSnapshot().status === "recovery") {
      return this.recoveryPoint;
    }
    return {
      version: 2,
      timer: this.core.getSnapshot(),
      serverTime: this.projectServerTime(),
    };
  }

  acceptServerTime(bounds: ServerTimeBounds): Completion | null {
    let completion: Completion | null = null;
    if (this.core.getSnapshot().status === "recovery" && this.recoveryPoint?.serverTime) {
      const old = this.recoveryPoint;
      const elapsedMin = bounds.earliestMs - old.serverTime!.latestMs;
      const elapsedMax = bounds.latestMs - old.serverTime!.earliestMs;
      const remainingMin = old.timer.remainingMs - elapsedMax;
      const remainingMax = old.timer.remainingMs - elapsedMin;

      // Invalid server-clock order or broad uncertainty requires user input.
      if (elapsedMin >= 0 && elapsedMax - elapsedMin <= 2 * CLOCK_POLICY.maxRoundTripMs) {
        if (remainingMax <= 0) completion = this.core.reconcile(0);
        else if (remainingMin > 0) {
          // Use the conservative upper bound. The timer may retain up to 4s.
          completion = this.core.reconcile(remainingMax);
        }
      }
      if (this.core.getSnapshot().status !== "recovery") {
        this.recoveryPoint = null;
        this.revision++;
      }
    }
    this.serverAnchor = { bounds, monotonicMs: this.previous.monotonicMs };
    return completion;
  }

  private projectServerTime(): ServerTimeBounds | null {
    if (!this.serverAnchor) return null;
    const elapsed = this.previous.monotonicMs - this.serverAnchor.monotonicMs;
    if (elapsed < 0 || elapsed > CLOCK_POLICY.serverAnchorMaxAgeMs) return null;
    return {
      earliestMs: this.serverAnchor.bounds.earliestMs + elapsed,
      latestMs: this.serverAnchor.bounds.latestMs + elapsed,
    };
  }
}
