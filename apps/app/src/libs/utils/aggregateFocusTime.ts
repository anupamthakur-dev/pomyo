
import type { SessionRecord } from "../../features/timer/engine/types";
import type { FocusTimeData } from "../../pages/routes/workspace/pages/analytics/components/FocusCharts";


function getMonday(date: Date) {
  const monday = new Date(date);
  const day = monday.getDay();

  monday.setDate(monday.getDate() - (day === 0 ? 6 : day - 1));
  monday.setHours(0, 0, 0, 0);

  return monday;
}

function getDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function aggregateFocusTime(
  records: readonly SessionRecord[],
  referenceDate = new Date(),
): FocusTimeData[] {
  const monday = getMonday(referenceDate);

  const week: FocusTimeData[] = Array.from(
    { length: 7 },
    (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);

      return {
        date: getDateKey(date),
        day: new Intl.DateTimeFormat("en", {
          weekday: "short",
        }).format(date),
        focusMinutes: 0,
      };
    },
  );

  const dailyTotals = new Map(
    week.map((day) => [day.date, day]),
  );

  for (const record of records) {
    if (record.mode !== "focus") continue;

    const dateKey = getDateKey(new Date(record.completedAt));
    const day = dailyTotals.get(dateKey);

    if (day) {
      day.focusMinutes += record.elapsedMs / 60_000;
    }
  }

  return week.map((day) => ({
    ...day,
    focusMinutes: Math.round(day.focusMinutes),
  }));
}
