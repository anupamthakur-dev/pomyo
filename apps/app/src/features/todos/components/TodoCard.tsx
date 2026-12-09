import {
  Button,
  Card,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@pomyo/ui";
import {
  DotsThreeOutlineVerticalIcon,
  PencilSimpleIcon,
  RepeatOnceIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import type { Todo } from "../collection";
import { useRef, useState } from "react";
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

  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <Card className="flex-row flex-wrap items-center gap-x-3 gap-y-2 p-4">
      <Checkbox
        checked={!!todo.completion}
        aria-label={`Mark ${todo.title} as ${todo.completion ? "incomplete" : "complete"}`}
        onCheckedChange={(checked) => onDoneChange(checked === true)}
      />

      <CardHeader className="min-w-0 flex-1 gap-1 p-0">
        <CardTitle
          title={todo.title}
          className={cn(
            "block w-full max-w-48 truncate sm:max-w-96",
            todo.completion && "text-foreground-muted line-through",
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

    
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          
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

              {todo.completion && todo.targetReachedBy && todo.estimate < 99 && (
                <DropdownMenuItem onSelect={onAddSession}>
                  <RepeatOnceIcon aria-hidden="true" size={16} />
                  Add 1 session
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                disabled={isCurrent}
                onSelect={(event) => {
                  event.preventDefault();
                  setMenuOpen(false);
                  onDelete();
                }}
              >
                <TrashIcon aria-hidden="true" size={16} />
                {isCurrent ? "Delete after session ends" : "Delete"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          
      </CardFooter>
      <Dialog
        open={confirmingDelete}
        onOpenChange={(open) => {
          if (!open) onCancelDelete();
        }}
      >
        <DialogContent
          aria-label={`Delete ${todo.title}?`}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            cancelButtonRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            actionsButtonRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Delete this todo?</DialogTitle>
          </DialogHeader>
         
            <p className="mt-1 break-words text-body-lg text-foreground-muted">
              {todo.title}
            </p>

           <DialogFooter>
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
        </DialogFooter>
        </DialogContent>
       
      </Dialog>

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
