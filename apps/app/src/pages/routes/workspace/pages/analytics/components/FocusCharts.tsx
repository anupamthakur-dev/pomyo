
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface FocusTimeData {
  date: string;
  day: string;
  focusMinutes: number;
}

interface FocusTimeChartProps {
  data: FocusTimeData[];
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = Math.round(minutes % 60);

  if (hours === 0) return `${remainingMinutes}m`;
  if (remainingMinutes === 0) return `${hours}h`;

  return `${hours}h ${remainingMinutes}m`;
}

function formatAxisDuration(minutes: number) {
  if (minutes === 0) return "0";
  if (minutes < 60) return `${minutes}m`;

  const hours = minutes / 60;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)}h`;
}

export function FocusTimeChart({ data }: FocusTimeChartProps) {
  const totalFocusMinutes = data.reduce(
    (total, item) => total + item.focusMinutes,
    0,
  );

  const hasData = totalFocusMinutes > 0;

  return (
    <section className="my-4 w-full rounded-2xl border border-border bg-surface p-5">
      {/* Header */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h3 className="text-body-lg font-medium text-foreground">
            Focus time
          </h3>
          <p className="mt-1 text-body text-foreground-muted">
            Your focus activity this week
          </p>
        </div>

        <div className="text-right">
          <p className="text-body-lg font-semibold tracking-tight text-foreground">
            {formatDuration(totalFocusMinutes)}
          </p>
          <p className="text-body text-foreground-muted">
            Total this week
          </p>
        </div>
      </div>

      {/* Chart */}
      <div className="h-[220px] w-full">
        {!hasData ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-foreground-muted">
              No focus activity this week
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 8, right: 4, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient
                  id="focusTimeGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="var(--pomyo-primary)"
                    stopOpacity={0.35}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--pomyo-primary)"
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                vertical={false}
                stroke="var(--pomyo-border)"
                strokeDasharray="3 5"
              />

              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: "var(--pomyo-primary)",
                  fontSize: 14,
                }}
                dy={10}
              />

              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: "var(--pomyo-primary)",
                  fontSize: 14,
                }}
                tickFormatter={formatAxisDuration}
                allowDecimals={false}
                width={42}
                dx={10}
              />

              <Tooltip
                cursor={{
                  stroke: "var(--pomyo-primary)",
                  strokeOpacity: 0.35,
                  strokeDasharray: "4 4",
                }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;

                  const minutes = Number(payload[0].value ?? 0);

                  return (
                    <div className="border border-border bg-surface-muted px-3 py-2 shadow-lg">
                      <p className="mb-1 text-xs text-foreground-muted">
                        {label}
                      </p>
                      <p className="text-sm font-semibold text-foreground">
                        {formatDuration(minutes)}
                      </p>
                    </div>
                  );
                }}
              />

              <Area
                type="monotone"
                dataKey="focusMinutes"
                stroke="var(--pomyo-primary)"
                strokeWidth={2.5}
                fill="url(#focusTimeGradient)"
                fillOpacity={1}
                activeDot={{
                  r: 5,
                  fill: "var(--pomyo-primary)",
                  stroke: "var(--surface)",
                  strokeWidth: 2,
                }}
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
