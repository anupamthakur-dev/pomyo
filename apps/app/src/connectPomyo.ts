import type { KeyValueStorage } from "./features/storage/guest";
import { Settings } from "./features/settings";
import { SessionSound } from "./features/sound";
import { TimerClient } from "./features/timer";
import { SessionHistory, TodoCollection } from "./features/todos";

export function connectPomyo(timer: TimerClient, storage: KeyValueStorage) {
  const settings = new Settings(storage);
  const history = new SessionHistory(storage);
  const todos = new TodoCollection(storage);

  // sessionStorage does not emit cross-tab storage events. Guest tabs are
  // intentionally independent, so no cross-tab reload is required here.
  const sound = new SessionSound();
  let sentTimer = "";
  const acknowledged = new Set<string>();

  function synchronize() {
    const state = timer.getSnapshot();
    if (state.connection !== "ready") return;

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
        history.record(event);
        let completedTodo = false;

        if (event.mode === "focus" && event.todoId) {
          const completedSessions = history.completedForTodo(event.todoId).length;
          completedTodo = todos.completeAtTarget(
            event.todoId,
            event.sessionId,
            completedSessions,
          );
        }

        todos.reload();
        timer.send({ type: "ack-history", id: event.sessionId, completedTodo });
        acknowledged.add(event.sessionId);
      } catch {
        // Pending entries survive checkpoint reload and retry on a later snapshot.
        break;
      }
    }
  }

  const subscriptions = [
    settings.subscribe(() => {
      if (settings.getSnapshot().sound.muted) sound.mute();
      synchronize();
    }),
    timer.subscribe(synchronize),
    timer.onComplete(() => sound.play(settings.getSnapshot().sound)),
  ];

  synchronize();
  return {
    settings,
    history,
    todos,
    sound,
    chooseTodo: (id: string | null) => timer.send({ type: "choose-todo", id }),
    setOnce: (seconds: number) => timer.send({ type: "set-once", seconds }),
    dispose() {
      subscriptions.forEach((stop) => stop());
      sound.close();
    },
  };
}
