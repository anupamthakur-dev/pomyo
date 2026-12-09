import { Button, Input, Label, Popover, PopoverContent, PopoverTrigger } from "@pomyo/ui";
import { cn } from "../../../../../../packages/ui/src/lib/cn";
import { useState, type FormEvent } from "react";
import type { TodoDraft, UpdateDraftArgs } from "../hooks/useTodoDraft";
import { DurationWheel } from "../../pomyo-dial";
import { ArrowUpIcon, XIcon } from "@phosphor-icons/react";

type TodoAddComposerProps = {
    draft:TodoDraft;
    onSubmit:(event: FormEvent<Element>) => void;
    onChange:(payload: UpdateDraftArgs<TodoDraft>)=>void;
    onClose:()=>void;
    className?:string;
}

export function TodoAddComposer({draft,onSubmit,onChange,onClose,className}:TodoAddComposerProps){
    return <form
                onSubmit={onSubmit}
                className={cn("grid gap-3 rounded-card bg-surface border border-border p-4 ",className)}
              >
                <Label className="grid gap-1 sr-only">
                  Todo title
                </Label>
                  <Input
                    autoFocus
                    required
                    maxLength={160}
                    className="border-none bg-transparent outline-none  p-2"
                    value={draft.title}
                    onChange={(e)=>onChange({title:e.target.value})}
                    placeholder="What needs to get done?"
                  />
                  <div className="flex justify-between items-end">
                <Label className="grid gap-1 text-foreground-muted">
                  Estimated focus sessions
               
                <EstimatedFocusSession value={Number(draft.estimate)} onChange={(value)=>onChange({estimate:String(value)})}/>
                   </Label>
                <div className="space-x-2">
                  <Button aria-label="close" type="button" variant="ghost" size={"sm"} onClick={onClose} leftIcon={<XIcon size={16}/>}/>
                  <Button aria-label="add todo" type="submit" size={"sm"} leftIcon={<ArrowUpIcon size={16} weight="bold"/>}/>
                </div>
                </div>
              </form>
}



type EstimatedFocusSessionProps = {
  value: number;
  onChange: (value: number) => void;
};

const PRESETS = [1, 2, 4];

export function EstimatedFocusSession({
  value,
  onChange,
}: EstimatedFocusSessionProps) {
  const [open, setOpen] = useState(false);
  const [wheelValue, setWheelValue] = useState(
    PRESETS.includes(value) ? 3 : value
  );

  const isCustom = !PRESETS.includes(value);

  const selectCustom = () => {
    const nextValue = isCustom ? value : wheelValue;

    setWheelValue(nextValue);
    onChange(nextValue);
    setOpen(true);
  };

  return (
    <div
      role="radiogroup"
      aria-label="Estimated focus sessions"
      className="flex items-center gap-2"
    >
      {PRESETS.map((preset) => (
        <button
          key={preset}
          type="button"
          role="radio"
          aria-checked={value === preset}
          onClick={() => onChange(preset)}
          className={cn(
            "inline-flex size-8 items-center justify-center rounded-input border ",
            value === preset
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-surface hover:bg-surface-muted"
          )}
        >
          {preset}
        </button>
      ))}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            role="radio"
            aria-checked={isCustom}
            aria-label={
              isCustom
                ? `Custom estimate, ${value} sessions`
                : "Choose a custom estimate"
            }
            onClick={selectCustom}
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-input border transition-colors",
              isCustom
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface hover:bg-surface-muted"
            )}
          >
            {isCustom ? value : "+"}
          </button>
        </PopoverTrigger>

        <PopoverContent className="w-auto p-3" align="start">
          <DurationWheel
            label="Estimated focus sessions"
            max={99}
            value={wheelValue}
            onChange={(nextValue) => {
              setWheelValue(nextValue);
              onChange(nextValue);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}