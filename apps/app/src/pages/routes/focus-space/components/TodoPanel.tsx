import { Container, Heading, Section } from "@pomyo/ui";
import { TodoList } from "../../../../features/todos/components/TodoList";
import { usePomyo } from "../../../../PomyoProvider";
import { useSyncExternalStore } from "react";

export default function TodoPanel({ headingId }: { headingId: string }) {
    const  {todos} = usePomyo();
    const items = useSyncExternalStore(todos.subscribe, todos.getSnapshot);

    const remaining = items.filter((item)=> !item.done).length;
    const completed = items.filter((item)=> item.done).length;

    const status = `${remaining} ${remaining>1?"remainings":"remaining"} ● ${completed} completed`;
  return (
    <Section spacing="none">
      <Container className="space-y-6 p-0">
        <header>
        <Heading id={headingId}>Your Todos</Heading>
        <p className="font-medium text-sm text-foreground-muted">{status}</p>
        </header>
        <TodoList />
      </Container>
    </Section>
  );
}
