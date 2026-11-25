import { useTimer } from "../../../../features/timer";


export function TimerDigits({ onEdit }: { onEdit?: () => void }) {
  const { timer, connection } = useTimer();
  const minutes = Math.floor(timer.remainingSeconds / 60);
  const seconds = timer.remainingSeconds % 60;
  const ready = connection === "ready" && timer.durationMs > 0;

  const display = ready ? String(minutes).padStart(2,"0") + ":" + String(seconds).padStart(2,"0") : "--:--";
  return (
    <h1 className="text-center font-timer text-timer font-bold leading-timer tracking-timer text-foreground-muted tabular-nums" >
      {ready && timer.status === "idle" && onEdit
        ? <button className="pointer-events-auto" aria-label={`Set time, currently ${display}`} onClick={onEdit}>{display}</button>
        : display}
    </h1>
  );
}