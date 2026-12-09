import { useId } from "react";
import { Button, Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@pomyo/ui";
import type { Todo } from "../collection";
import { useTimer } from "../../timer";
import { usePomyo } from "../../../PomyoProvider";

export function TodoFocusAction({ todo, close }: { todo: Todo; close?: () => void }) {
  const { timer, pomodoro, connection, send } = useTimer();
  const { chooseTodo } = usePomyo();
  const descriptionId = useId();
  const selected = pomodoro.nextTodo === todo.id;
  const current = timer.mode === "focus" && pomodoro.sessionTodo === todo.id;
  const sessionId = timer.sessionId;

  if (current && timer.status === "recovery") {
    return <span className="text-sm">Awaiting recovery</span>;
  }
  if (current && sessionId && (timer.status === "running" || timer.status === "paused")) {
    return (
      <Popover key={sessionId}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" disabled={connection !== "ready"}>End focus…</Button>
        </PopoverTrigger>
        <PopoverContent aria-label="End this focus session?" aria-describedby={descriptionId}
          onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}>
          <p className="font-medium">End this focus session?</p>
          <p id={descriptionId} className="mt-1 text-sm">
            The timer will reset. This unfinished session won’t count toward “{todo.title}”.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <PopoverClose asChild><Button type="button" variant="ghost">Cancel</Button></PopoverClose>
            <Button type="button" disabled={connection !== "ready"}
              onClick={() => send({ type: "end-todo-focus", sessionId, todoId: todo.id })}>
              Reset &amp; clear selection
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    );
  }
  if (todo.completion) return null;
  const next = timer.mode === "break" || timer.status !== "idle";
  return (
    <Button type="button" variant="ghost" disabled={connection !== "ready"} onClick={() => {
      chooseTodo(selected ? null : todo.id);
      if (!selected) close?.();
    }}>
      {selected ? "Clear selection" : next ? "Focus next" : "Focus"}
    </Button>
  );
}
