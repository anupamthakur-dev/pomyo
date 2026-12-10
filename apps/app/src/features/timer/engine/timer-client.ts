import type { PomodoroState, PomodoroCommand } from "./pomodoro";
import type { KeyValueStorage } from "../../storage/guest/contracts";
import { isCheckpoint, type TimerCheckpoint } from "./checkpoint";
import { INITIAL_SNAPSHOT, type Completion, type SessionRecord, type TimerCommand, type TimerSnapshot, type WorkerEvent } from "./types";

export interface TimerClientSnapshot {
  readonly pomodoro: Readonly<PomodoroState>;
  readonly connection: "connecting" | "ready" | "failed" | "destroyed";
  readonly timer: TimerSnapshot;
  readonly pending?: readonly SessionRecord[];
  readonly error: string | null;
}

export class TimerClient {
  private worker: Worker | null = null;
  private state: TimerClientSnapshot = Object.freeze({
    pomodoro: { phase: "focus" as const, completedFocus: 0, flow: false, bufferSeconds: 0 },
    connection: "connecting",
    timer: INITIAL_SNAPSHOT,
    error: null,
  });
  private listeners = new Set<() => void>();
  private completionListeners = new Set<(event: Completion) => void>();

  private storageKey: string;
  private storage: KeyValueStorage | undefined;
  private persistCheckpoint: ((checkpoint: TimerCheckpoint) => Promise<void>) | undefined;
  private checkpointWriteQueue: Promise<void> = Promise.resolve();
  private cleanupLifecycle: () => void = () => {};

  constructor(options: {
    storage?: KeyValueStorage;
    storageKey?: string;
    serverTimeUrl?: string;
    initialCheckpoint?: TimerCheckpoint | null;
    persistCheckpoint?: (checkpoint: TimerCheckpoint) => Promise<void>;
  }) {
    this.storage = options.storage;
    this.persistCheckpoint = options.persistCheckpoint;
    this.storageKey = options.storageKey ?? "pomyo.timer.v2";
    let checkpoint: TimerCheckpoint | undefined;
    if (Object.prototype.hasOwnProperty.call(options, "initialCheckpoint")) {
      if (isCheckpoint(options.initialCheckpoint)) checkpoint = options.initialCheckpoint;
    } else if (this.storage) {
      try {
        const saved: unknown = JSON.parse(this.storage.getItem(this.storageKey) ?? "null");
        if (isCheckpoint(saved)) checkpoint = saved;
      } catch {
        // Start a new timer if storage is unavailable or invalid.
      }
    }
    try {
      this.worker = new Worker(new URL("./timer.worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = this.handleMessage;
      this.worker.onerror = (event) => this.fail(event.message || "Timer worker failed.");
      this.worker.onmessageerror = () => this.fail("Unable to read timer worker message.");
      this.worker.postMessage({
        type: "bootstrap", checkpoint, serverTimeUrl: options.serverTimeUrl,
      });
      const reconcile = () => {
        if (this.worker && this.state.connection !== "failed") this.send({ type: "sync" });
      };
      const onVisible = () => {
        if (document.visibilityState === "visible") reconcile();
      };
      document.addEventListener("visibilitychange", onVisible);
      window.addEventListener("pageshow", reconcile);
      window.addEventListener("online", reconcile);
      this.cleanupLifecycle = () => {
        document.removeEventListener("visibilitychange", onVisible);
        window.removeEventListener("pageshow", reconcile);
        window.removeEventListener("online", reconcile);
      };
    } catch (error) {
      this.fail(error instanceof Error ? error.message : "Unable to start timer worker.");
    }
  }

  getSnapshot = (): TimerClientSnapshot => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  onComplete = (listener: (completion: Completion) => void): (() => void) => {
    this.completionListeners.add(listener);
    return () => { this.completionListeners.delete(listener); };
  };

  send = (command: TimerCommand | PomodoroCommand): void => {
    if (!this.worker || this.state.connection === "failed" || this.state.connection === "destroyed") {
      throw new Error("Timer worker is unavailable.");
    }
    // Worker messages are ordered, including commands posted before ready.
    this.worker.postMessage(command);
  };

  /** Wait for all queued asynchronous checkpoint writes to settle. */
  flushCheckpoints(): Promise<void> {
    return this.checkpointWriteQueue;
  }

  destroy(): void {
    this.cleanupLifecycle();
    this.worker?.terminate();
    this.worker = null;
    this.publish({ ...this.state, connection: "destroyed" });
    this.listeners.clear();
    this.completionListeners.clear();
  }

  private handleMessage = ({ data }: MessageEvent<WorkerEvent | { type: "checkpoint"; checkpoint: TimerCheckpoint }>): void => {
    switch (data.type) {
      case "checkpoint": {
        if (data.checkpoint.pending?.length || this.state.pending?.length) {
          this.publish({ ...this.state, pending: data.checkpoint.pending ?? [] });
        }
        if (this.storage) {
          try {
            this.storage.setItem(this.storageKey, JSON.stringify(data.checkpoint));
          } catch {
            this.publish({ ...this.state, error: "Session recovery could not be saved on this device." });
          }
        }
        if (this.persistCheckpoint) {
          const checkpoint = data.checkpoint;
          this.checkpointWriteQueue = this.checkpointWriteQueue
            .then(() => this.persistCheckpoint?.(checkpoint))
            .then(() => {
              if (this.state.error?.startsWith("Session recovery could not be saved")) {
                this.publish({ ...this.state, error: null });
              }
            })
            .catch((error: unknown) => {
              this.publish({
                ...this.state,
                error: error instanceof Error
                  ? `Session recovery could not be saved: ${error.message}`
                  : "Session recovery could not be saved on this device.",
              });
            });
        }
        break;
      }
      case "ready":
        this.publish({ ...this.state, connection: "ready" });
        break;
      case "snapshot":
        this.publish({ ...this.state, pomodoro: data.pomodoro ?? this.state.pomodoro, timer: Object.freeze(data.snapshot) });
        break;
      case "error":
        this.publish({ ...this.state, error: data.message });
        break;
      case "complete":
        for (const listener of [...this.completionListeners]) {
          this.safely(() => listener(data.completion));
        }
        break;
    }
  };

  private fail(message: string): void {
    this.cleanupLifecycle();
    this.worker?.terminate();
    this.worker = null;
    this.publish({ ...this.state, connection: "failed", error: message });
  }

  private publish(state: TimerClientSnapshot): void {
    this.state = Object.freeze(state);
    for (const listener of [...this.listeners]) this.safely(listener);
  }

  private safely(callback: () => void): void {
    try { callback(); }
    catch (error) { console.error("Timer subscriber failed", error); }
  }
}
