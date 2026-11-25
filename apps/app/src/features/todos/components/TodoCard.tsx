import {
  Button,
  Card,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@pomyo/ui";
import {
  DotsThreeOutlineVerticalIcon,
  PencilSimpleIcon,
  RepeatOnceIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import type { Todo } from "../collection";
import { useRef } from "react";
import { cn } from "../../../../../../packages/ui/src/lib/cn";
import { TodoFocusAction } from "./TodoFocusAction";

type TodoCardProps = {
  todo: Todo;
  completedSessions: number;
  statusLabel?: string;
  isCurrent: boolean;
  confirmingDelete: boolean;
  onDoneChange: (done: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  onAddSession: () => void;
};

export default function TodoCard({
  todo,
  completedSessions,
  statusLabel,
  isCurrent,

  confirmingDelete,
  onDoneChange,
  onAddSession,
  onEdit,
  onDelete,
  onConfirmDelete,
  onCancelDelete,
}: TodoCardProps) {
  const actionsButtonRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const openingDeleteRef = useRef(false);
  return (
    <Card className="flex-row flex-wrap items-center gap-x-3 gap-y-2 p-4">
      <Checkbox
        checked={todo.done}
        aria-label={`Mark ${todo.title} as ${todo.done ? "incomplete" : "complete"}`}
        onCheckedChange={(checked) => onDoneChange(checked === true)}
      />

      <CardHeader className="min-w-0 flex-1 gap-1 p-0">
        <CardTitle
          title={todo.title}
          className={cn(
            "block w-full max-w-48 truncate sm:max-w-96",
            todo.done && "text-foreground-muted line-through",
          )}
        >
          {todo.title}
        </CardTitle>

        <p className="flex flex-wrap items-center gap-x-2 text-xs text-foreground-muted">
          <span>
            {completedSessions} / {todo.estimate} sessions
          </span>

          {statusLabel && (
            <span className="font-medium text-foreground">{statusLabel}</span>
          )}
        </p>
      </CardHeader>

      <CardFooter className="ml-auto flex items-center gap-1 p-0">
        <TodoFocusAction todo={todo} />

        <Popover
          open={confirmingDelete}
          onOpenChange={(open) => {
            if (!open) onCancelDelete();
          }}
        >
          <DropdownMenu>
            <PopoverAnchor asChild>
              <DropdownMenuTrigger asChild>
                <Button
                  ref={actionsButtonRef}
                  type="button"
                  variant="ghost"
                  aria-label={`More actions for ${todo.title}`}
                >
                  <DotsThreeOutlineVerticalIcon
                    aria-hidden="true"
                    weight="fill"
                    size={20}
                  />
                </Button>
              </DropdownMenuTrigger>
            </PopoverAnchor>

            <DropdownMenuContent
              align="end"
              onCloseAutoFocus={(event) => {
                if (openingDeleteRef.current) {
                  event.preventDefault();
                  openingDeleteRef.current = false;
                }
              }}
            >
              <DropdownMenuItem onSelect={onEdit}>
                <PencilSimpleIcon aria-hidden="true" size={16} />
                Edit
              </DropdownMenuItem>

              {todo.done && todo.targetReachedBy && todo.estimate < 99 && (
                <DropdownMenuItem onSelect={onAddSession}>
                  <RepeatOnceIcon aria-hidden="true" size={16} />
                  Add 1 session
                </DropdownMenuItem>
              )}
              <DropdownMenuItem disabled={isCurrent} onSelect={onDelete}>
                <TrashIcon aria-hidden="true" size={16} />
                {isCurrent ? "Delete after session ends" : "Delete"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <PopoverContent
            align="end"
            sideOffset={6}
            aria-label={`Delete ${todo.title}?`}
            className="w-64 p-4"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              cancelButtonRef.current?.focus();
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              actionsButtonRef.current?.focus();
            }}
          >
            <p className="text-sm font-medium">Delete this todo?</p>
            <p className="mt-1 break-words text-sm text-foreground-muted">
              {todo.title}
            </p>

            <div className="mt-4 flex justify-between gap-2">
              <Button
                ref={cancelButtonRef}
                type="button"
                variant="ghost"
                onClick={onCancelDelete}
                size={"sm"}
              >
                Cancel
              </Button>

              <Button type="button" size={"sm"} onClick={onConfirmDelete}>
                Delete todo
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </CardFooter>

      {/* {confirmingDelete && (
       
        <div
          role="group"
          aria-label={`Confirm deletion of ${todo.title}`}
          className="flex w-full flex-wrap items-center gap-2 border-t pt-3"
        >
          <span className="mr-auto text-sm">Delete this todo?</span>
          <Button type="button" variant="ghost" onClick={onCancelDelete}>
            Cancel
          </Button>
          <Button type="button" onClick={onConfirmDelete}>
            Confirm delete
          </Button>
        </div>
      )} */}
    </Card>
  );
}
