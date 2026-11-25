
import { useEffect, useState } from "react";
import { useTimer } from "../";
import  { usePomyo } from "../../../PomyoProvider";

const MODE_LABELS = {
  focus: "Deep Focus 🍅",
 break: "Break ☕",
  } as const;

export default function TimerDocumentTitle() {
  const { timer, connection, pomodoro } = useTimer();
  const {todos} = usePomyo();

  const [isHidden, setIsHidden] = useState(
    document.visibilityState === "hidden"
  );

  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsHidden(document.visibilityState === "hidden");
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, []);

  useEffect(() => {
    if (
      !isHidden ||
      connection !== "ready" ||
      timer.status !== "running"
    ) {
      document.title = "Pomyo";
      return;
    }

    const minutes = Math.floor(timer.remainingSeconds / 60);
    const seconds = timer.remainingSeconds % 60;

    const display = `${String(minutes).padStart(2, "0")}:${String(
      seconds
    ).padStart(2, "0")}`;

    const mode = MODE_LABELS[timer.mode];

    const todoTitle =
      timer.mode === "focus"
        ? todos.getSnapshot().find((todo)=>todo.id===pomodoro.sessionTodo)?.title
        : undefined;

    document.title = todoTitle
      ? `${display} · ${todoTitle} · ${mode}`
      : `${display} · ${mode} · Pomyo`;
  }, [
    isHidden,
    connection,
    timer.status,
    timer.remainingSeconds,
    timer.mode,
    pomodoro.sessionTodo,
    todos
  ]);

  useEffect(() => {
    return () => {
      document.title = "Pomyo";
    };
  }, []);

  return null;
}
