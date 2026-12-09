import { forwardRef, useImperativeHandle, useOptimistic } from "react";
import { useTimer } from "../../timer";
import TodoCard from "./TodoCard";
import TodoEmpty from "./TodoEmpty";
import { useTodos } from "../hooks/useTodos";
import { useTodoDraft } from "../hooks/useTodoDraft";
import { TodoAddComposer } from "./TodoAddComposer";
import type { Todo } from "../collection";
import { formatDate } from "../../../libs/utils";
import { AnimatePresence, motion } from "motion/react";

export type TodosFilter = "All" | "Open" | "Completed";
export type TodoListRef = {
  openCreateDraft: () => void;
};

export const TodoList = forwardRef<
  TodoListRef,
  { filter: TodosFilter; draftId?: string }
>(function ({ filter, draftId }, ref) {
  const {
    todos,
    filterTodoBy,
    onDoneChange,
    addOneSession,
    deleteTodo,
    deleting,
    error,
    getTodoCounts,
    currentTodoId,
    nextTodoId,
  } = useTodos();
  const {
    draft,
    updateDraft,
    closeDraft,
    edit,
    addTodo,
    error: DraftError,
  } = useTodoDraft();
  const { timer } = useTimer();

  const focusSessionStatus =
    timer.mode === "focus" &&
    (timer.status === "running" ||
      timer.status === "paused" ||
      timer.status === "recovery")
      ? timer.status
      : null;

  const statusLabels = {
    running: "Focusing",
    paused: "Paused",
    recovery: "Awaiting recovery",
  } as const;

  useImperativeHandle(
    ref,
    () => ({
      openCreateDraft: () => {
        if (!draft) edit();
      },
    }),
    [draft, edit],
  );
  const filteredItems = filterTodoBy(filter);
 

  let groupedByDate = new Map<string, { todos: Todo[] }>();
  filteredItems.forEach((item) => {
    const date =
      filter === "Completed"
        ? formatDate(item.completion?.completedAt as number)
        : formatDate(item.createdAt);

    if (groupedByDate.has(date)) {
      const prev = groupedByDate.get(date)?.todos ?? [];
      groupedByDate.set(date, { todos: [...prev, item] });
      return;
    }
    groupedByDate.set(date, { todos: [] });
    groupedByDate.set(date, { todos: [item] });
  });

  const datePrefix =
    filter === "All" || filter === "Open" ? "added " : "completed ";

  return (
    <div className="mx-auto grid w-full  gap-4 px-2 pb-8 ">
      {error || (DraftError && <p role="alert">{error ?? DraftError}</p>)}
      {draft && (
        <TodoAddComposer
          draft={draft}
          onSubmit={addTodo}
          onClose={closeDraft}
          onChange={updateDraft}
        />
      )}

      {filterTodoBy(filter).length === 0 && (
        <TodoEmpty
          variant={
            todos.length === 0
              ? "firstTodo"
              : filter === "Completed"
                ? "completed"
                : "open"
          }
        />
      )}
      <div>
  <AnimatePresence initial={false}>
    {Array.from(groupedByDate.entries()).map(([dateKey, value]) => (
      <motion.div
        key={dateKey}
        layout
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="mb-4 space-y-2"
      >
        <h3 className="text-xs text-foreground-muted">
          {datePrefix + dateKey}
        </h3>
        <ul className="grid gap-2 pl-4 ml-2 border-l border-border ">
          <AnimatePresence initial={false}>
            {value.todos.map((item) => {
              const isCurrent = currentTodoId === item.id;
              const isQueued = nextTodoId === item.id;

              const statusLabel =
                isCurrent && focusSessionStatus
                  ? statusLabels[focusSessionStatus]
                  : isQueued
                    ? "Up next"
                    : undefined;

              return (
                <motion.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={{ duration: 0.25 }}
                >
                  <TodoCard
                    todo={item}
                    completedSessions={getTodoCounts.get(item.id) ?? 0}
                    statusLabel={statusLabel}
                    isCurrent={isCurrent}
                    onDoneChange={(done) => onDoneChange(item.id, done)}
                    onDelete={() => deleteTodo.onDelete(item.id)}
                    onConfirmDelete={() => {
                      const deletedId = deleting;
                      const success = deleteTodo.onConfirmDelete();
                      if (success && draftId === deletedId) closeDraft();
                    }}
                    confirmingDelete={deleting === item.id}
                    onEdit={() => edit(item)}
                    onCancelDelete={deleteTodo.onCancelDelete}
                    onAddSession={() => addOneSession(item)}
                  />
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </motion.div>
    ))}
  </AnimatePresence>
</div>

    </div>
  );
});
