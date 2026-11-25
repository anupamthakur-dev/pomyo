/// <reference lib="webworker" />
import {
  PomodoroController,
  isPhase,
  validPrefs,
  validSeconds,
} from "./pomodoro";
let controller: PomodoroController;
import { TimerRuntime } from "./timer-runtime";
import { serverBounds } from "./clock-policy";
import { isCheckpoint, type TimerCheckpoint } from "./checkpoint";
import { isTimerCommand, type Completion, type WorkerEvent } from "./types";

const scope = self as DedicatedWorkerGlobalScope;
const sample = () => ({ monotonicMs: performance.now() });
let runtime: TimerRuntime | null = null;
let endpoint: string | undefined;
let timeout: ReturnType<typeof setTimeout> | undefined;
let lastPublished = "";
let lastCheckpointAt = 0;
let lastServerAttempt = -Infinity;
let syncing = false;

type Event = WorkerEvent | { type: "checkpoint"; checkpoint: TimerCheckpoint };
const send = (event: Event) => scope.postMessage(event);

function publish(completion: Completion | null, force = false): void {
  if (!runtime) return;
  if (completion) controller.complete(completion);
  const snapshot = runtime.core.getSnapshot();
  const signature = [
    snapshot.sessionId,
    snapshot.mode,
    snapshot.status,
    snapshot.durationMs,
    snapshot.remainingSeconds,
    JSON.stringify(controller.state),
  ].join(":");
  if (force || signature !== lastPublished) {
    lastPublished = signature;
    send({ type: "snapshot", snapshot, pomodoro: { ...controller.state } });
  }
  // Persist completion before notifying subscribers. Storage itself is asynchronous
  // relative to a crash, so analytics still needs durable idempotency.
  if (force || performance.now() - lastCheckpointAt >= 5000 || completion) {
    send({
      type: "checkpoint",
      checkpoint: {
        ...runtime.checkpoint(),
        pending: controller.pending,
        pomodoro: { ...controller.state },
      },
    });
    lastCheckpointAt = performance.now();
  }
  if (completion) send({ type: "complete", completion });
}

async function syncServer(): Promise<void> {
  if (
    !runtime ||
    !endpoint ||
    syncing ||
    performance.now() - lastServerAttempt < 10000
  )
    return;
  syncing = true;
  lastServerAttempt = performance.now();
  const instance = runtime;
  publish(instance.tick());
  const revision = instance.revision;
  const sent = sample();
  try {
    const response = await fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
      credentials: "omit",
    });
    if (!response.ok) return;
    const body: unknown = await response.json();
    const received = sample();
    const completion = instance.tick();
    publish(completion);
    if (runtime !== instance || revision !== instance.revision) return;
    if (
      !body ||
      typeof body !== "object" ||
      !("nowMs" in body) ||
      typeof body.nowMs !== "number"
    )
      return;
    const bounds = serverBounds(body.nowMs, sent, received);
    if (bounds) publish(instance.acceptServerTime(bounds), true);
  } catch {
    // Recovery remains explicit when the endpoint is unavailable.
  } finally {
    syncing = false;
    schedule();
  }
}

function schedule(): void {
  clearTimeout(timeout);
  if (!runtime) return;
  const snapshot = runtime.core.getSnapshot();
  if (
    snapshot.status !== "running" &&
    snapshot.status !== "recovery" &&
    !controller.state.bufferSeconds
  )
    return;
  const boundary = controller.state.bufferSeconds
    ? 100
    : snapshot.status === "running"
      ? snapshot.remainingMs % 1000 || 1000
      : 1000;
  timeout = setTimeout(
    () => {
      controller.updateBuffer();
      publish(runtime!.tick());
      if (performance.now() - lastServerAttempt >= 30000) void syncServer();
      schedule();
    },
    Math.max(1, Math.min(1000, boundary)),
  );
}

scope.onmessage = (event: MessageEvent<unknown>) => {
  const data = event.data;
  if (
    data &&
    typeof data === "object" &&
    "type" in data &&
    data.type === "bootstrap"
  ) {
    if (runtime) return;
    const checkpoint =
      "checkpoint" in data && isCheckpoint(data.checkpoint)
        ? data.checkpoint
        : undefined;
    endpoint =
      "serverTimeUrl" in data && typeof data.serverTimeUrl === "string"
        ? data.serverTimeUrl
        : undefined;
    runtime = new TimerRuntime(sample, () => crypto.randomUUID(), checkpoint);
    controller = new PomodoroController(runtime, checkpoint);
    publish(null, true);
    send({ type: "ready" });
    void syncServer();
    schedule();
    return;
  }
  if (runtime && data && typeof data === "object" && "type" in data) {
    const command =
      data.type === "preferences" &&
      "prefs" in data &&
      validPrefs(data.prefs) &&
      "revision" in data &&
      typeof data.revision === "number" &&
      Number.isSafeInteger(data.revision)
        ? {
            type: "preferences" as const,
            prefs: data.prefs,
            revision: data.revision,
          }
        : data.type === "set-once" &&
            "seconds" in data &&
            validSeconds(data.seconds)
          ? { type: "set-once" as const, seconds: data.seconds }
          : data.type === "end-todo-focus" &&
              "sessionId" in data &&
              typeof data.sessionId === "string" &&
              "todoId" in data &&
              typeof data.todoId === "string"
            ? {
                type: "end-todo-focus" as const,
                sessionId: data.sessionId,
                todoId: data.todoId,
              }
            : data.type === "choose-todo" &&
                "id" in data &&
                (data.id === null || typeof data.id === "string")
              ? { type: "choose-todo" as const, id: data.id }
              : data.type === "ack-history" &&
                  "id" in data &&
                  typeof data.id === "string"
                ? {
                    type: "ack-history" as const,
                    id: data.id,
                    completedTodo:
                      "completedTodo" in data && data.completedTodo === true,
                  }
                : data.type === "select-phase" &&
                    "phase" in data &&
                    isPhase(data.phase)
                  ? { type: "select-phase" as const, phase: data.phase }
                  : data.type === "set-flow" &&
                      "enabled" in data &&
                      typeof data.enabled === "boolean"
                    ? { type: "set-flow" as const, enabled: data.enabled }
                    : data.type === "cancel-flow"
                      ? { type: "cancel-flow" as const }
                      : null;
    if (command) {
      publish(controller.command(command), true);
      schedule();
      return;
    }
  }
  if (!runtime || !isTimerCommand(data)) {
    send({
      type: "error",
      message: "Invalid timer command or timer not ready.",
    });
    return;
  }
  try {
    publish(controller.command(data), true);
    if (data.type === "start" || data.type === "resume" || data.type === "sync")
      void syncServer();
    schedule();
  } catch (error) {
    send({
      type: "error",
      message: error instanceof Error ? error.message : "Timer command failed.",
    });
  }
};
