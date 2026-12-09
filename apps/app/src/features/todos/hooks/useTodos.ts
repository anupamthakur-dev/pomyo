import { useCallback, useMemo, useState, useSyncExternalStore, } from "react";
import { usePomyo } from "../../../PomyoProvider";
import type { TodosFilter } from "../components/TodoList";
import type { Todo } from "../collection";
import { useTimer } from "../../timer";

export function useTodos() {
  const { todos, chooseTodo,history } = usePomyo();
  const { pomodoro } = useTimer();
  const items = useSyncExternalStore(todos.subscribe, todos.getSnapshot);
  const getTodoCounts = useMemo(() => history.countsByTodo(), [history, items]);

  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
   
  const currentTodoId = useMemo(()=>pomodoro.sessionTodo,[pomodoro.sessionTodo]);
  const nextTodoId = pomodoro.nextTodo;

  function filterTodoBy(filter: TodosFilter) {
  const items = todos.getSnapshot();

  switch (filter) {
    case "Open":
      return items.filter((todo) => todo.completion === null);

    case "Completed":
      return items.filter((todo) => todo.completion !== null);

    case "All":
      return items;
  }
}

  function perform(action: () => void) {
    try {
      action();
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save your changes.",
      );
    }
  }


  function addOneSession(item: Todo) {
    const sessionId = item.targetReachedBy;
    if (!sessionId) return;

    perform(() => {
      if (todos.resolveTargetNotice(item.id, sessionId, true)) {
        chooseTodo(item.id);
      }
    });
  }

  const onDelete = useCallback((todoId: string)=>{
    const isCurrent = currentTodoId === todoId;
    console.log(todoId)
    if (!isCurrent) setDeleting(todoId);

  },[currentTodoId])

function onConfirmDelete(): boolean {
  if (!deleting) return false;

  const id = deleting;
  const isCurrent = pomodoro.sessionTodo === id;
  const isQueued = pomodoro.nextTodo === id;

  let success = false;

  perform(() => {
    if (isCurrent) {
      setDeleting(null);
      throw new Error(
        "Finish or reset this focus session before deleting its todo.",
      );
    }

    todos.remove(id);
    if (isQueued) chooseTodo(null);
    setDeleting(null);

    success = true;
  });

  return success;
}

  function onCancelDelete() {
    setDeleting(null);
  }

 function onDoneChange(todoId: string, done: boolean) {
  perform(() => {
    if (done) {
      todos.completeManually(todoId);
      if (nextTodoId === todoId) chooseTodo(null);
    }else{
      todos.reopen(todoId)
    }
  });
}

  return {
    todos: items,
    getTodoCounts,
    filterTodoBy,
    addOneSession,
    deleteTodo:{
        onDelete,
        onCancelDelete,
        onConfirmDelete
    },
    onDoneChange,
    error,
    deleting,
    currentTodoId,
    nextTodoId
  };
}
