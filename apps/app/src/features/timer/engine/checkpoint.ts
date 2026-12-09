import type { TimerSnapshot } from "./types";
import type { ServerTimeBounds } from "./clock-policy";

export interface TimerCheckpoint {
  pending?: import("./types").SessionRecord[];
  pomodoro?: import("./pomodoro").PomodoroState;
  version: 2;
  timer: TimerSnapshot;
  serverTime: ServerTimeBounds | null;
}

/** Validate persisted browser data before it enters the worker. */
export function isCheckpoint(value: unknown): value is TimerCheckpoint {
  if (!value || typeof value !== "object") return false;
  const checkpoint = value as Partial<TimerCheckpoint>;
  const timer = checkpoint.timer;
  if (checkpoint.version !== 2 || !timer || typeof timer !== "object")
    return false;
  if (
    !["focus", "break"].includes(timer.mode) ||
    !["idle", "running", "paused", "completed", "recovery"].includes(
      timer.status,
    ) ||
    !Number.isFinite(timer.durationMs) ||
    timer.durationMs < 0 ||
    timer.durationMs > 86400000 ||
    !Number.isFinite(timer.remainingMs) ||
    timer.remainingMs < 0 ||
    timer.remainingMs > timer.durationMs ||
    timer.remainingSeconds !== Math.ceil(timer.remainingMs / 1000) ||
    !(
      timer.sessionId === null ||
      (typeof timer.sessionId === "string" && timer.sessionId.length > 0)
    ) ||
    (["running", "paused", "completed", "recovery"].includes(timer.status) &&
      !timer.sessionId) ||
    (timer.status === "running" && timer.remainingMs === 0) ||
    (timer.status === "completed" && timer.remainingMs !== 0)
  )
    return false;

  if (checkpoint.serverTime === null) return true;
  const bounds = checkpoint.serverTime;
  return (
    !!bounds &&
    Number.isFinite(bounds.earliestMs) &&
    Number.isFinite(bounds.latestMs) &&
    bounds.earliestMs > 0 &&
    bounds.latestMs >= bounds.earliestMs &&
    bounds.latestMs - bounds.earliestMs <= 2000
  );
}
