import { useEffect, useSyncExternalStore } from "react";
import { toast } from "@pomyo/ui";
import { usePomyo } from "../../../PomyoProvider";

export function TodoCompletionToast() {
  const { todos, history, chooseTodo } = usePomyo();
  const items = useSyncExternalStore(todos.subscribe, todos.getSnapshot);

  const pending = items.find(
    todo => todo.completion && todo.showTargetNotice && todo.targetReachedBy,
  );

  const { id, title, estimate, targetReachedBy } = pending ?? {};

  useEffect(() => {
    if (!id || !targetReachedBy || !estimate) return;

    const todoId = id;
    const sessionId = targetReachedBy;
    const toastId = `todo-target-${sessionId}`;
    const completed = history.forTodo(todoId).length;

    async function resolve(extend: boolean) {
      try {
        const changed = await todos.resolveTargetNotice(todoId, sessionId, extend);
        if (changed && extend) chooseTodo(todoId);
      } catch {
        toast.error("Couldn’t save your change. Try again from the todo list.");
      }
    }

    toast.success("Session target reached", {
      id: toastId,
      description: `${title} · ${completed} of ${estimate} focus sessions complete`,
      duration: 10_000,
      action:
        estimate < 99
          ? { label: "Add 1 session", onClick: () => { void resolve(true); } }
          : undefined,
      onDismiss: () => { void resolve(false); },
      onAutoClose: () => { void resolve(false); },
    });

    return () => {
      toast.dismiss(toastId);
    };
  }, [todos, history, chooseTodo, id, title, estimate, targetReachedBy]);

  return null;
}