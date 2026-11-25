import { Settings } from "./features/settings";
import { SessionSound } from "./features/sound";
import { TimerClient } from "./features/timer";
import { SessionHistory, TodoCollection } from "./features/todos";

export function connectPomyo(timer: TimerClient, storage: Storage) {
  const settings = new Settings(storage);
  const history = new SessionHistory(storage);
  const todos = new TodoCollection(storage);
  const onStorage = (event: StorageEvent) => {
    if (
      event.storageArea === storage &&
      (!event.key ||
        event.key.startsWith("pomyo.v2.todo.") ||
        event.key.startsWith("pomyo.history."))
    )
      todos.reload();
  };
  window.addEventListener("storage", onStorage);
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
      if (!pending.some((event) => event.sessionId === id))
        acknowledged.delete(id);
    }
    for (const event of pending) {
      if (acknowledged.has(event.sessionId)) continue;
      try {
        history.record(event);

let completedTodo = false;

if (event.mode === "focus" && event.todoId) {
  const completedSessions = history.forTodo(event.todoId).length;

  completedTodo = todos.completeAtTarget(
    event.todoId,
    event.sessionId,
    completedSessions,
  );
}

todos.reload();

timer.send({
  type: "ack-history",
  id: event.sessionId,
  completedTodo,
});

acknowledged.add(event.sessionId);
      } catch {
        break;
      } // Pending entries survive reload and retry on the next snapshot.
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
      window.removeEventListener("storage", onStorage);
      subscriptions.forEach((stop) => stop());
      sound.close();
    },
  };
}
