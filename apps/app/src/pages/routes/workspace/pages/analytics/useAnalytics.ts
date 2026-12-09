
import { useSessionHistory } from "../../../../../features/todos/hooks/useSessionHistory";
import { formatFocusTime } from "../../../../../libs/utils";

export function useAnalytics() {
  const sessionRecords = useSessionHistory();

  const focusRecords = sessionRecords.filter(
    (record) => record.mode === "focus",
  );

  const completedRecords = focusRecords.filter(
    (record) => record.status === "completed",
  );

   const interruptedRecords = focusRecords.filter(
    (record) => record.status === "interrupted",
  );

  // Includes completed and interrupted focus sessions.
  const totalFocusElapsedMs = focusRecords.reduce(
    (total, record) => total + record.elapsedMs,
    0,
  );

  // Only completed focus sessions contribute to the average.
  const completedFocusElapsedMs = completedRecords.reduce(
    (total, record) => total + record.elapsedMs,
    0,
  );

  const totalFocusTime = formatFocusTime(totalFocusElapsedMs);

  const totalCompletedSession = completedRecords.length;

  const averageSession =
    totalCompletedSession > 0
      ? formatFocusTime(
          Math.floor(completedFocusElapsedMs / totalCompletedSession),
        )
      : null;

  const completionRate = Math.floor((completedRecords.length / (completedRecords.length + interruptedRecords.length)) * 100);

  

  return {
    totalFocusTime,
    totalCompletedSession,
    averageSession,
    completionRate : completionRate > 0 ? completionRate : null
  };
}
