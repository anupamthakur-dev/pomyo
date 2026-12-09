import { Button, Container, Heading, Section, TextLink } from "@pomyo/ui";
import {
  TodoList,
  type TodoListRef,
} from "../../../../features/todos/components/TodoList";
import { usePomyo } from "../../../../PomyoProvider";
import { useRef, useSyncExternalStore } from "react";
import { NavLink } from "react-router";

export default function TodoPanel({ headingId }: { headingId: string }) {
  const { todos } = usePomyo();

  const items = useSyncExternalStore(todos.subscribe, todos.getSnapshot);

  const todoListRef = useRef<TodoListRef>(null);
  const remaining = items.filter((item) => !item.completion).length;
  const completed = items.filter((item) => item.completion).length;
  
  return (
    <Section spacing="none" className="p-4">
      <Container className="space-y-6 p-0">
        <header className="sticky top-0 bg-surface p-4 flex justify-between items-end">
          <div>
            <Heading id={headingId}>Your Todos</Heading>
            <p className="font-medium text-sm text-foreground-muted flex gap-2">
             <span>{`${remaining} ${remaining > 1 ? "remainings" : "remaining"}`}</span>
             <span>●</span>
             <TextLink as={NavLink} to={"/workspace/todos?tab=Completed"} >{`${completed} completed`}</TextLink>
            </p>
          </div>
          <Button
            onClick={() => {
              todoListRef.current?.openCreateDraft();
            }}
          >
            Add todo
          </Button>
        </header>
        <TodoList filter="Open" ref={todoListRef} />
      </Container>
    </Section>
  );
}
