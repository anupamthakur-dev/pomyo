import { useTimer } from "../../../../features/timer";


export function TimerDigits() {
  const { timer, connection } = useTimer();
  const minutes = Math.floor(timer.remainingSeconds / 60);
  const seconds = timer.remainingSeconds % 60;
  const ready = connection === "ready" && timer.durationMs > 0;

  return (
    <h1 className="text-center font-timer text-timer font-bold leading-timer tracking-timer text-foreground-muted tabular-nums">
      {ready
        ? `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
        : "--:--"}
    </h1>
  );
}