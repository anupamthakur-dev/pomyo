import { useTimer } from "../../../../features/timer";
import { ModeSwitcher } from "./ModeSwitcher";

const modes = [
  { value: "focus", label: "Focus" },
  { value: "shortBreak", label: "Short break" },
  { value: "longBreak", label: "Long break" },
] as const;

export function FocusModeSwitcher() {
  const { connection, timer, pomodoro, send } = useTimer();

  return (
    <ModeSwitcher
      modes={modes}
      value={pomodoro.phase}
      disabled={
        connection !== "ready" ||
        (timer.status !== "idle" && timer.status !== "completed")
      }
      onValueChange={(phase) => send({ type: "select-phase", phase })}
    />
  );
}