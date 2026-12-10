import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,

  CardFooter,
  Checkbox,
  toast,

  TextLink,
} from "@pomyo/ui";
import { usePomyo } from "../../../../../../PomyoProvider";
import TodoEmpty from "../../../../../../features/todos/components/TodoEmpty";
import type { Todo } from "../../../../../../features/todos/collection";
import { TodoFocusAction } from "../../../../../../features/todos/components/TodoFocusAction";
import { cn } from "../../../../../../../../../packages/ui/src/lib/cn";
import { useTimer } from "../../../../../../features/timer";
import { useMemo, useState, useSyncExternalStore } from "react";
import { motion,AnimatePresence } from "motion/react";
import { NavLink } from "react-router";
import { ArrowUpRightIcon } from "@phosphor-icons/react";

export default function OpenTodos() {
  const { pomodoro } = useTimer();
  const { todos, chooseTodo, history } = usePomyo();
  const sessionRecords = useSyncExternalStore(history.subscribe, history.getSnapshot);
  const counts = useMemo(() => history.countsByTodo(), [history, sessionRecords]);
  const items = useSyncExternalStore(todos.subscribe, todos.getSnapshot);

  const openTodos = items.filter((todo) => !todo.completion);
  const visibleOpenTodos = openTodos.slice(0,4);

  const [completingIds, setCompletingIds] = useState<Set<string>>(
  new Set()
);

const handleDone = (
  todo: Todo,
  done: boolean,
  isQueued: boolean,
) => {
  if (!done) {
    void Promise.resolve(todos.reopen(todo.id)).catch(() => {
      toast.error("Couldn’t update the todo. Try again.");
    });
    return;
  }
if (completingIds.has(todo.id)) return;
  setCompletingIds((prev) => new Set(prev).add(todo.id));

  setTimeout(async () => {
    try {
      const completed = await todos.completeManually(todo.id);
      if (completed && isQueued) chooseTodo(null);
    } catch {
      toast.error("Couldn’t save the todo. Try again.");
    } finally {
      setCompletingIds((prev) => {
        const next = new Set(prev);
        next.delete(todo.id);
        return next;
      });
    }
  }, 350);
};

  return (
    <Card>
      <CardHeader >
        <CardTitle>Open todos</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
 <AnimatePresence mode="popLayout">
  {visibleOpenTodos.map((todo) => {
    const isCompleting = completingIds.has(todo.id);

    return (
      <motion.div
        key={todo.id}
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: 12 }}
        transition={{ duration: 0.25 }}
      >
        <SimpleTodoCard
  todo={todo}
  isCompleting={isCompleting}
  completedSessions={counts.get(todo.id) ?? 0}
  onDoneChange={(done) =>
    handleDone(todo, done, pomodoro.nextTodo === todo.id)
  }
/>
      </motion.div>
    );
  })}
</AnimatePresence>

  {openTodos.length === 0 && <TodoEmpty variant="open" />}
</CardContent>
{
  openTodos.length > 4 && <CardFooter className="flex-row justify-between items-center">
    <div>Showing {visibleOpenTodos.length} of {openTodos.length}</div>
    <TextLink as={NavLink} to={"/workspace/todos?tab=Open"} icon={<ArrowUpRightIcon size={16} />} iconPosition="end">View all</TextLink>
  </CardFooter>
}
    </Card>
  );
}

function SimpleTodoCard({
  todo,
  onDoneChange,
  completedSessions,
  isCompleting,
}: {
  todo: Todo;
  onDoneChange: (done: boolean) => void;
  completedSessions: number;
  isCompleting: boolean;
}) {
  const isDone = todo.completion !== null || isCompleting;

  return (
    <Card className="flex-row flex-wrap items-center gap-x-3 gap-y-2 p-4">
      <Checkbox
        checked={isDone}
        aria-label={`Mark ${todo.title} as ${isDone ? "incomplete" : "complete"}`}
        onCheckedChange={(checked) => onDoneChange(checked === true)}
        disabled={isCompleting}
      />

      <CardHeader className="min-w-0 flex-1 gap-1 p-0">
        <CardTitle
          title={todo.title}
          className={cn(
            "block w-full max-w-48 truncate sm:max-w-96",
            isDone && "text-foreground-muted line-through",
          )}
        >
          {todo.title}
        </CardTitle>

        <p className="flex flex-wrap items-center gap-x-2 text-xs text-foreground-muted">
          <span>
            {completedSessions} / {todo.estimate} sessions
          </span>
        </p>
      </CardHeader>

      <CardFooter>
        <TodoFocusAction todo={todo} />
      </CardFooter>
    </Card>
  );
}