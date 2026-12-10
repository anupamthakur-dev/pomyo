import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { usePomyo } from "../../../PomyoProvider";
import type { TodosFilter } from "../components/TodoList";
import type { Todo } from "../collection";
import { useTimer } from "../../timer";

export function useTodos() {
  const { todos, chooseTodo, history } = usePomyo();
  const { pomodoro } = useTimer();
  const items = useSyncExternalStore(todos.subscribe, todos.getSnapshot);
  const sessionRecords = useSyncExternalStore(history.subscribe, history.getSnapshot);
  const getTodoCounts = useMemo(() => history.countsByTodo(), [history, sessionRecords]);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const currentTodoId = pomodoro.sessionTodo;
  const nextTodoId = pomodoro.nextTodo;

  function filterTodoBy(filter: TodosFilter) {
    switch (filter) {
      case "Open": return items.filter((todo) => todo.completion === null);
      case "Completed": return items.filter((todo) => todo.completion !== null);
      case "All": return items;
    }
  }

  async function perform(action: () => unknown | Promise<unknown>) {
    try { await action(); setError(""); return true; }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your changes.");
      return false;
    }
  }

  async function addOneSession(item: Todo) {
    const sessionId = item.targetReachedBy;
    if (!sessionId) return;
    const changed = await perform(async () => {
      if (await todos.resolveTargetNotice(item.id, sessionId, true)) chooseTodo(item.id);
    });
    return changed;
  }

  const onDelete = useCallback((todoId: string) => {
    if (currentTodoId !== todoId) setDeleting(todoId);
  }, [currentTodoId]);

  async function onConfirmDelete(): Promise<boolean> {
    if (!deleting || busy) return false;
    const id = deleting;
    const isCurrent = pomodoro.sessionTodo === id;
    const isQueued = pomodoro.nextTodo === id;
    if (isCurrent) {
      setError("Finish or reset this focus session before deleting its todo.");
      setDeleting(null);
      return false;
    }
    setBusy(true);
    const success = await perform(async () => {
      await todos.remove(id);
      if (isQueued) chooseTodo(null);
      setDeleting(null);
    });
    setBusy(false);
    return success;
  }

  function onCancelDelete() { if (!busy) setDeleting(null); }

  async function onDoneChange(todoId: string, done: boolean) {
    await perform(async () => {
      if (done) {
        await todos.completeManually(todoId);
        if (nextTodoId === todoId) chooseTodo(null);
      } else {
        await todos.reopen(todoId);
      }
    });
  }

  return {
    todos: items,
    getTodoCounts,
    filterTodoBy,
    addOneSession,
    deleteTodo: { onDelete, onCancelDelete, onConfirmDelete },
    onDoneChange,
    error,
    deleting,
    currentTodoId,
    nextTodoId,
  };
}
