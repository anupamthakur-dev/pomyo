export type TimerMode = "focus" | "break";
export type TimerStatus = "idle" | "running" | "paused" | "completed" | "recovery";

export interface TimerSnapshot {
  readonly sessionId: string | null;
  readonly mode: TimerMode;
  readonly status: TimerStatus;
  readonly durationMs: number;
  readonly remainingMs: number;
  readonly remainingSeconds: number;
}

export type TimerCommand =
  | { type: "configure"; mode: TimerMode; durationSeconds: number }
  | { type: "start" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "reset" }
  | { type: "sync" }
  | { type: "accept-recovery" };

export interface Completion {
  phase?: import("./pomodoro").Phase;
  todoId?: string | null;
  readonly recovered?: boolean;
  readonly sessionId: string;
  readonly mode: TimerMode;
  readonly durationMs: number;
}

export type SessionStatus = "completed" | "interrupted";
export type InterruptionReason = "manual-reset" | "recovery-reset";

export interface SessionRecord {
  readonly sessionId: string;
  readonly mode: TimerMode;
  readonly phase: import("./pomodoro").Phase;
  readonly status: SessionStatus;
  readonly durationMs: number;
  readonly elapsedMs: number;
  readonly startedAt: number | null;
  readonly completedAt: number;
  readonly todoId?: string | null;
  readonly interruptionReason?: InterruptionReason;
  readonly recovered: boolean;
}
export type WorkerEvent =
  | { type: "ready" }
  | { type: "snapshot"; pomodoro?: import("./pomodoro").PomodoroState; snapshot: TimerSnapshot }
  | { type: "complete"; completion: Completion }
  | { type: "error"; message: string };

export const INITIAL_SNAPSHOT: TimerSnapshot = Object.freeze({
  sessionId: null,
  mode: "focus",
  status: "idle",
  durationMs: 0,
  remainingMs: 0,
  remainingSeconds: 0,
});

export function isTimerCommand(value: unknown): value is TimerCommand {
  if (!value || typeof value !== "object" || !("type" in value)) return false;
  switch (value.type) {
    case "configure":
      return "mode" in value && (value.mode === "focus" || value.mode === "break")
        && "durationSeconds" in value && typeof value.durationSeconds === "number"
        && Number.isFinite(value.durationSeconds)
        && value.durationSeconds > 0 && value.durationSeconds <= 86400;
    case "start":
    case "pause":
    case "resume":
    case "reset":
    case "accept-recovery":
    case "sync":
      return true;
    default:
      return false;
  }
}
