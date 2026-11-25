import { Card, CardDescription } from "@pomyo/ui";
import {
  CheckSquareOffsetIcon,
  ListChecksIcon,
  ListPlusIcon,
} from "@phosphor-icons/react";

const emptyStates = {
  firstTodo: {
    icon: ListPlusIcon,
    message: "Add your first todo to choose what to focus on.",
  },
  open: {
    icon: CheckSquareOffsetIcon,
    message: "All caught up. You’ve completed every todo.",
  },
  completed: {
    icon: ListChecksIcon,
    message: "Completed todos will appear here.",
  },
} as const;

type TodoEmptyProps = {
  variant: keyof typeof emptyStates;
};

export default function TodoEmpty({ variant }: TodoEmptyProps) {
  const { icon: Icon, message } = emptyStates[variant];

  return (
    <Card variant="ghost" className="items-center gap-2 px-4 py-8 text-center my-12">
      <Icon size={48} weight="duotone"  className="text-primary/90" aria-hidden="true" />
      <CardDescription>{message}</CardDescription>
    </Card>
  );
}