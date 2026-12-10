import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Checkbox,
} from "@pomyo/ui";
import { usePomyo } from "../../../../../../PomyoProvider";
import { useSyncExternalStore, useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Todo } from "../../../../../../features/todos/collection";
import { cn } from "../../../../../../../../../packages/ui/src/lib/cn";


export default function History() {
  const { todos, history } = usePomyo();

  const todoSnapshot = useSyncExternalStore(
    todos.subscribe,
    todos.getSnapshot
  );

  const sessionRecords = useSyncExternalStore(history.subscribe, history.getSnapshot);
  const completedTodos = todoSnapshot.filter((todo) => todo.completion);



  const counts = useMemo(
    () => history.countsByTodo(),
    [history, sessionRecords]
  );

  const visibleTodos = completedTodos.slice(0, 5);

  return (
    <Card>
      <CardHeader className="flex-row justify-between items-center">
        <CardTitle>Today's Completed todo</CardTitle>
        <div 
  aria-label={`total ${completedTodos.length ?? 0} completed todo`} 
  className="text-link font-bold"
>
  {completedTodos.length ?? 0}
</div>

      </CardHeader>

      <CardContent className="space-y-2">
        {visibleTodos.length > 0 ? (
          <AnimatePresence mode="popLayout">
            {visibleTodos.map((todo) => (
              <motion.div
                key={todo.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <HistoryTodoCard
                  todo={todo}
                  completedSessions={counts.get(todo.id) ?? 0}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        ) : (
          <p className="py-6 text-center text-sm text-foreground-muted">
            Completed todos will appear here.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function HistoryTodoCard({
  todo,
  completedSessions,
}: {
  todo: Todo;
  completedSessions: number;
}) {
  return (
    <div className="flex items-center gap-4 rounded-lg bg-surface-muted p-4">
       <Checkbox
              checked={true}
              
            />

      <div className="min-w-0 flex-1">
        <p
          title={todo.title}
          className={cn("truncate text-body-lg font-medium ")}
        >
          {todo.title}
        </p>

        <p className="text-xs text-foreground-muted">
          {completedSessions} {completedSessions === 1 ? "session" : "sessions"}
        </p>
      </div>
    </div>
  );
}