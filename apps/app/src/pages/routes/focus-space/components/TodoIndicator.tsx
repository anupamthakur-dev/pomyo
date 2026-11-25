import { useId, useMemo, useSyncExternalStore } from "react";
import { CaretUpIcon, PlusIcon } from "@phosphor-icons/react";
import { usePomyo } from "../../../../PomyoProvider";
import { useTimer } from "../../../../features/timer";
import type { FocusSpaceControlsProps } from "./FocusSpaceControls";

type Props = Pick<FocusSpaceControlsProps, "toggleProps">;

export default function TodoIndicator({ toggleProps }: Props) {
  const { todos, history } = usePomyo();
  const { timer, pomodoro } = useTimer();
  const items = useSyncExternalStore(todos.subscribe, todos.getSnapshot);
  const descriptionId = useId();

  const inFocusSession =
    timer.mode === "focus" &&
    (timer.status === "running" ||
      timer.status === "paused" ||
      timer.status === "recovery");

  // Once a session starts, its todo stays attached until that session ends.
  const todoId = inFocusSession ? pomodoro.sessionTodo : pomodoro.nextTodo;
  const todo = items.find((item) => item.id === todoId);

  // The collection publishes a fresh snapshot when session history changes.
  // This avoids reading localStorage on every timer tick.
  const completedSessions = useMemo(() => {
    if (!todoId) return 0;
    return history.forTodo(todoId).length;
  }, [history, items, todoId]);

  const buttonClass =
    "mx-auto flex min-h-11 max-w-full flex-col items-start gap-1 rounded-lg " +
    "text-left focus-visible:outline-2 focus-visible:outline-offset-4 " +
    "focus-visible:outline-focus-ring";

  if (!todo) {
    return (
      <button
        {...toggleProps}
        type="button"
        aria-label={inFocusSession ? "Choose a todo for the next focus session" : "Choose a todo"}
        aria-describedby={descriptionId}
        className={buttonClass}
      >
        <span id={descriptionId} className="px-1 text-sm text-foreground-muted">
          {inFocusSession ? "Free focus session" : "Nothing in focus yet"}
        </span>

        <span className="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-medium">
          <PlusIcon size={16} weight="bold" aria-hidden="true" />
          {inFocusSession ? "Choose next todo" : "Choose a todo"}
        </span>
      </button>
    );
  }

  const statusLabel = inFocusSession
    ? {
        running: "Focusing",
        paused: "Paused",
        recovery: "Awaiting recovery",
      }[timer.status as "running" | "paused" | "recovery"]
    : "Up next";

  const sessionNumber = completedSessions + 1;

  const focusSessionRunning = timer.status === "running";

  return (
    <button
      {...toggleProps}
      type="button"
      aria-label={`Open todos, ${todo.title}`}
      aria-describedby={descriptionId}
      className={buttonClass}
    >
      <span
        aria-hidden="true"
        className="text-xs font-medium uppercase tracking-wide text-brand"
      >
        {sessionNumber}/{todo.estimate} session · <span className={`${focusSessionRunning?"text-shimmer":""}`}>{statusLabel}</span>
      </span>

      <span id={descriptionId} className="sr-only">
        {statusLabel}. Session {sessionNumber} of {todo.estimate} estimated.
      </span>

      <span className="flex max-w-full items-center gap-4">
        <span className="min-w-0 max-w-48 truncate font-medium text-foreground sm:max-w-72">
          {todo.title}
        </span>
        <CaretUpIcon size={18} weight="bold" aria-hidden="true" />
      </span>
    </button>
  );
}