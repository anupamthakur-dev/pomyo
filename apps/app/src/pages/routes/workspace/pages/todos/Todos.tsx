import {
  Button,
  Section,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@pomyo/ui";

import {
  TodoList,
  type TodoListRef,
  type TodosFilter,
} from "../../../../../features/todos/components/TodoList";

import { useSearchParams } from "react-router";
import { useRef, useState } from "react";

const filters = ["All", "Open", "Completed"] as const;

export function Todos() {
  const [searchParams] = useSearchParams();

  const initialTab = searchParams.get("tab");
  const validTab = filters.includes(initialTab as TodosFilter)
    ? (initialTab as TodosFilter)
    : "All";

  const [tab, setTab] = useState<TodosFilter>(validTab);

  const todoListRef = useRef<TodoListRef | null>(null);

  return (
    <Section spacing="sm" >
      <Tabs value={tab} onValueChange={(value) => setTab(value as TodosFilter)}>
        <div className="flex justify-between px-2  bg-background rounded-tooltip sticky left-0 top-16">
          <TabsList>
            {filters.map((value) => (
              <TabsTrigger key={value} value={value}>
                {value}
              </TabsTrigger>
            ))}
          </TabsList>

          <Button onClick={() => todoListRef.current?.openCreateDraft()}>
            Add todo
          </Button>
        </div>

        <TabsContent value={tab}>
          <TodoList ref={todoListRef} filter={tab} />
        </TabsContent>
      </Tabs>
    </Section>
  );
}