import { Button } from "@pomyo/ui";
import { useTimer } from "../../../../features/timer";
import { useEffect } from "react";

export default function TimerActions() {
  const { timer, pomodoro, connection, send } = useTimer();
const { status } = timer;
const disabled = connection !== "ready";

useEffect(() => {
  function handleKeyDown(event: KeyboardEvent) {
    if (
      event.code !== "Space" ||
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      disabled
    ) {
      return;
    }

    // Let focused controls handle Space, including Radix triggers and checkboxes.
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.closest(
          'button, input, textarea, select, a[href], summary, [role="button"], ' +
          '[role="checkbox"], [role="switch"], [role="radio"], [role="combobox"], ' +
          '[role="slider"], [role="tab"], [role="menu"], [role="listbox"], [role="dialog"], dialog',
        ))
    ) {
      return;
    }

    if (status !== "idle" && status !== "paused" && status !== "running") return;

event.preventDefault();
if (event.repeat) return;

const command = {
  idle: "start",
  paused: "resume",
  running: "pause",
} as const;

send({ type: command[status] });
  }

  window.addEventListener("keydown", handleKeyDown);
  return () => window.removeEventListener("keydown", handleKeyDown);
}, [disabled, status, send]);
  

  if (status === "recovery") {
    return (
      <div role="group" aria-label="Timer recovery" className="flex flex-wrap justify-center gap-2">
        <Button
          type="button"
          size="lg"
          disabled={disabled}
          onClick={() => send({ type: "accept-recovery" })}
        >
          Keep remaining time
        </Button>

        <Button
          type="button"
          variant="ghost"
          disabled={disabled}
          onClick={() => send({ type: "reset" })}
        >
          Reset
        </Button>
      </div>
    );
  }

  const isBuffering = pomodoro.bufferSeconds > 0;
  const primaryAction =
    status === "running"
      ? ({ label: "Pause", type: "pause" } as const)
      : status === "paused"
        ? ({ label: "Resume", type: "resume" } as const)
        : ({ label: isBuffering ? "Start now" : "Start", type: "start" } as const);

  return (
    <div role="group" aria-label="Timer actions" className="flex items-center justify-center gap-2">
      <Button
        type="button"
        size="lg"
        disabled={disabled}
        onClick={() => send({ type: primaryAction.type })}
      >
        {primaryAction.label}
      </Button>

      {isBuffering && (
        <Button
          type="button"
          size="lg"
          variant="ghost"
          disabled={disabled}
          onClick={() => send({ type: "cancel-flow" })}
        >
          Cancel auto-start
        </Button>
      )}

      {(status === "running" || status === "paused") && (
        <Button
          type="button"
          size="lg"
          variant="ghost"
          disabled={disabled}
          onClick={() => send({ type: "reset" })}
        >
          Reset
        </Button>
      )}
    </div>
  );
}