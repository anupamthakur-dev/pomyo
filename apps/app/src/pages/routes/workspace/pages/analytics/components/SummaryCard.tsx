import type { ReactNode } from "react";

interface SummaryCardProps {
  title: string;
  metrics: ReactNode;
  description: string;
}
export function SummaryCard({ title, metrics, description }: SummaryCardProps) {
  return (
    <article className="min-w-sm p-4 bg-surface">
      <h2 className="text-body-lg font-semibold">{title}</h2>
      <div>
        {metrics}
      </div>

      <p className="text-foreground-muted">{description}</p>
    </article>
  );
}
