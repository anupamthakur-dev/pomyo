import type { TimerClient } from "./features/timer/engine/timer-client";
import { SessionSound } from "./features/sound";
import type { AuthenticatedPersistence } from "./features/storage/indexeddb/authenticated-persistence";
import { createAuthenticatedServices } from "./features/storage/indexeddb/authenticated-services";
import type { PomyoSyncEngine } from "./features/sync";

export function connectAuthenticatedPomyo(
  timer: TimerClient,
  persistence: AuthenticatedPersistence,
  snapshot: Awaited<ReturnType<AuthenticatedPersistence["load"]>>,
  sync: PomyoSyncEngine,
) {
  const { settings, history, todos } = createAuthenticatedServices(persistence, snapshot);
  const sound = new SessionSound();
  let sentTimer = "";
  let processing = false;
  let disposed = false;
  let refreshing = false;
  let refreshQueued = false;
  let lastRefreshedAt = sync.getSnapshot().lastSyncedAt;
  const acknowledged = new Set<string>();

  async function refreshFromPersistence() {
    if (disposed) return;
    if (refreshing) {
      refreshQueued = true;
      return;
    }
    refreshing = true;
    try {
      do {
        refreshQueued = false;
        const next = await persistence.load();
        if (disposed) return;
        todos.hydrate(next.todos);
        history.hydrate(next.sessions);
        settings.hydrate(next.preferences);
      } while (refreshQueued && !disposed);
    } catch (error) {
      console.error("Could not refresh synchronized Pomyo data.", error);
    } finally {
      refreshing = false;
    }
  }

  const stopSyncState = sync.subscribe(() => {
    const state = sync.getSnapshot();
    if (state.status !== "idle" || state.lastSyncedAt === null || state.lastSyncedAt === lastRefreshedAt) return;
    lastRefreshedAt = state.lastSyncedAt;
    void refreshFromPersistence();
  });

  async function synchronize() {
    if (processing || disposed) return;
    const state = timer.getSnapshot();
    if (state.connection !== "ready") return;
    processing = true;
    try {
      const prefs = settings.getSnapshot().timer;
      const signature = JSON.stringify(prefs);
      if (signature !== sentTimer) {
        timer.send({ type: "preferences", prefs, revision: settings.revision });
        sentTimer = signature;
      }

      const pending = state.pending ?? [];
      for (const id of acknowledged) {
        if (!pending.some((event) => event.sessionId === id)) acknowledged.delete(id);
      }
      for (const event of pending) {
        if (acknowledged.has(event.sessionId)) continue;
        try {
          await history.record(event);
          let completedTodo = false;
          if (event.mode === "focus" && event.todoId) {
            completedTodo = await todos.completeAtTarget(
              event.todoId,
              event.sessionId,
              history.completedForTodo(event.todoId).length,
            );
          }
          if (disposed) return;
          timer.send({ type: "ack-history", id: event.sessionId, completedTodo });
          acknowledged.add(event.sessionId);
        } catch {
          // Leave the worker event pending. The next timer snapshot retries persistence.
          break;
        }
      }
    } finally {
      processing = false;
    }
  }

  const requestSync = () => {
    if (!refreshing && !disposed) sync.requestSync();
  };

  const subscriptions = [
    settings.subscribe(() => {
      if (settings.getSnapshot().sound.muted) sound.mute();
      void synchronize();
      requestSync();
    }),
    todos.subscribe(requestSync),
    history.subscribe(requestSync),
    timer.subscribe(() => { void synchronize(); }),
    timer.onComplete(() => sound.play(settings.getSnapshot().sound)),
  ];

  sync.start();
  void sync.syncNow();
  void synchronize();

  return {
    settings,
    history,
    todos,
    sound,
    sync,
    chooseTodo: (id: string | null) => timer.send({ type: "choose-todo", id }),
    setOnce: (seconds: number) => timer.send({ type: "set-once", seconds }),
    dispose() {
      disposed = true;
      subscriptions.forEach((stop) => stop());
      stopSyncState();
      sync.dispose();
      sound.close();
      void sync.whenIdle().finally(() => persistence.close());
    },
  };
}
