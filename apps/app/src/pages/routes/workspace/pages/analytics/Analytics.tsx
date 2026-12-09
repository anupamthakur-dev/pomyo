import { Heading, Section } from "@pomyo/ui";
import { SummaryCard } from "./components/SummaryCard";
import { useAnalytics } from "./useAnalytics";
import { FocusTimeChart } from "./components/FocusCharts";
import { useSessionHistory } from "../../../../../features/todos/hooks/useSessionHistory";
import { useMemo } from "react";
import { aggregateFocusTime } from "../../../../../libs/utils";

export function Analytics() {
  const { totalFocusTime, totalCompletedSession, averageSession,completionRate } =
    useAnalytics();

     const sessionRecords = useSessionHistory();

  const weeklyFocusData = useMemo(
    () => aggregateFocusTime(sessionRecords),
    [sessionRecords],
  );
  
  return (
    <Section spacing="sm">
      <Heading as="h2">Analytics</Heading>
      <p className="text-foreground-muted">Understand your focus patterns</p>

      <section className="grid grid-cols-1 lg:grid-cols-2 p-2 gap-2">
        <SummaryCard
          title="Focus time"
          metrics={
            <p className="text-title font-semibold">
              {totalFocusTime.hours !== 0 && (
                <span className="text-primary">
                  {totalFocusTime.hours}
                  <span className="text-foreground-muted text-heading">hr</span>
                </span>
              )}
              {totalFocusTime.minutes && (
                <span className="text-primary">
                  {totalFocusTime.minutes}
                  <span className="text-foreground-muted text-heading">
                    min
                  </span>
                </span>
              )}
            </p>
          }
          description="Total focused time"
        />
        <SummaryCard
          title="Sessions"
          metrics={<p className="text-title font-semibold text-primary">{totalCompletedSession}</p>}
          description="Completed focus sessions"
        />
        {averageSession && (
          <SummaryCard
            title="Average session"
            metrics={
              <p className="text-title font-semibold">
                {averageSession.hours !== 0 && (
                  <span className="text-primary">
                    {averageSession.hours}
                    <span className="text-foreground-muted text-heading">
                      hr
                    </span>
                  </span>
                )}
                {averageSession.minutes && (
                  <span className="text-primary">
                    {averageSession.minutes}
                    <span className="text-foreground-muted text-heading">
                      min
                    </span>
                  </span>
                )}
              </p>
            }
            description="Total focused time"
          />
        )}
        {
        completionRate &&
        <SummaryCard
          title="Completion Rate"
          metrics={<p className="text-title font-semibold text-primary">{completionRate}%</p>}
          description="Focus sessions completed"
        />
        }
      </section>
      <FocusTimeChart data={weeklyFocusData}/>
    </Section>
  );
}
