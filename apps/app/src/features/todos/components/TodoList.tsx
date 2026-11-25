import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from "@pomyo/ui";
import { usePomyo } from "../../../PomyoProvider";
import { useTimer } from "../../timer";
import type { Todo } from "../collection";
import TodoCard from "./TodoCard";
import TodoEmpty from "./TodoEmpty";

export function TodoList() {
  const { todos, history, chooseTodo } = usePomyo();
  const items = useSyncExternalStore(todos.subscribe, todos.getSnapshot);
  // The collection also publishes after history is recorded or changed in another tab.
  const counts = useMemo(() => history.countsByTodo(), [history, items]);
  const { timer, pomodoro } = useTimer();

  const focusSessionStatus =
    timer.mode === "focus" &&
    (timer.status === "running" ||
      timer.status === "paused" ||
      timer.status === "recovery")
      ? timer.status
      : null;

  const currentTodoId = focusSessionStatus ? pomodoro.sessionTodo : null;
  const nextTodoId = pomodoro.nextTodo;

  const statusLabels = {
    running: "Focusing",
    paused: "Paused",
    recovery: "Awaiting recovery",
  } as const;

  const [draft, setDraft] = useState<{
    id?: string;
    title: string;
    estimate: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"Open" | "Completed" | "All">("All");
  const [deleting, setDeleting] = useState<string | null>(null);

  function filterTodoBy(filter: "Open" | "Completed" | "All"): Todo[] {
    return items.filter(
      (item) => filter === "All" || item.done === (filter === "Completed"),
    );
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

  function edit(item?: Todo) {
    setDraft({
      id: item?.id,
      title: item?.title ?? "",
      estimate: String(item?.estimate ?? 1),
    });
    setError("");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    perform(() => {
      todos.save(draft.title, Number(draft.estimate), draft.id);
      if (!draft.id && filter === "Completed") setFilter("Open");
      setDraft(null);
    });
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


  return (
    <div className="mx-auto grid w-full  gap-4 px-2 pb-8 ">
      {error && <p role="alert">{error}</p>}
      <Tabs defaultValue="All" >
        <div className="flex justify-between sticky -top-4 left-0 py-2 bg-surface">
          <TabsList>
            {(["All", "Open", "Completed"] as const).map((value) => (
              <TabsTrigger key={value} value={value}>
                {value}
              </TabsTrigger>
            ))}
          </TabsList>
          <Button disabled={!!draft} onClick={() => edit()}>
            Add todo
          </Button>
        </div>
        {draft && (
          <form
            onSubmit={submit}
            className="grid gap-3 rounded-2xl bg-background p-4 m-2"
          >
            <label className="grid gap-1">
              Todo title
              <input
                autoFocus
                required
                maxLength={160}
                className="rounded-lg border p-2"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label className="grid gap-1">
              Estimated focus sessions
              <input
                required
                type="number"
                min={1}
                max={99}
                className="w-20 rounded-lg border p-2"
                value={draft.estimate}
                onChange={(e) =>
                  setDraft({ ...draft, estimate: e.target.value })
                }
              />
            </label>
            <div>
              <Button type="submit">
                {draft.id ? "Save changes" : "Add todo"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDraft(null)}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
        {(["All", "Open", "Completed"] as const).map((value) => (
          <TabsContent value={value} key={value}>
            {filterTodoBy(value).length === 0 && (
              <TodoEmpty
                variant={
                  items.length === 0
                    ? "firstTodo"
                    : filter === "Completed"
                      ? "completed"
                      : "open"
                }
              />
            )}
            <ul className="grid gap-2">
              {filterTodoBy(value).map((item) => {
                const isCurrent = currentTodoId === item.id;
                const isQueued = nextTodoId === item.id;

                const statusLabel =
                  isCurrent && focusSessionStatus
                    ? statusLabels[focusSessionStatus]
                    : isQueued
                      ? "Up next"
                      : undefined;

                return (
                  <li key={item.id}>
                    <TodoCard
                      todo={item}
                      completedSessions={counts.get(item.id) ?? 0}
                      statusLabel={statusLabel}
                     
                      isCurrent={isCurrent}
                   
                      onDoneChange={(done) =>
                        perform(() => {
                          todos.setDone(item.id, done);
                          if (done && isQueued) chooseTodo(null);
                        })
                      }
                      onDelete={() => {
                        if (!isCurrent) setDeleting(item.id);
                      }}
                      onConfirmDelete={() =>
                        perform(() => {
                          // Recheck because Flow mode may have started while confirmation was open.
                          if (isCurrent) {
                            setDeleting(null);
                            throw new Error(
                              "Finish or reset this focus session before deleting its todo.",
                            );
                          }

                          todos.remove(item.id);
                          if (isQueued) chooseTodo(null);
                          if (draft?.id === item.id) setDraft(null);
                          setDeleting(null);
                        })
                      }
                      confirmingDelete={deleting === item.id}
                   
                      onEdit={() => edit(item)}
                     
                      onCancelDelete={() => setDeleting(null)}
                      onAddSession={() => addOneSession(item)}
                    />
                  </li>
                );
              })}
            </ul>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
