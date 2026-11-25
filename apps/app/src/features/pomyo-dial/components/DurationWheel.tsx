import { useLayoutEffect, useMemo, useRef } from "react";

const ROW_HEIGHT = 44;
const TYPE_DELAY = 900;

type DurationWheelProps = {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
};

export function DurationWheel({
  label,
  value,
  max,
  onChange,
}: DurationWheelProps) {
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ digits: "", time: 0 });

  // Keep the value within the wheel's valid range.
  const selected = Math.max(0, Math.min(max, value));

  // Synchronize the physical wheel position with the controlled value.
useLayoutEffect(() => {
  const node = list.current;
  if (!node) return;

  const frame = requestAnimationFrame(() => {
    node.scrollTop = selected * ROW_HEIGHT;
  });

  return () => cancelAnimationFrame(frame);
}, [selected, max]);

  function select(next: number) {
    const bounded = Math.max(0, Math.min(max, next));

    // Avoid unnecessary updates to the parent.
    if (bounded !== selected) {
      onChange(bounded);
    }
  }

  const rows = useMemo(
    () =>
      Array.from({ length: max + 1 }, (_, n) => (
        <div aria-hidden="true" key={n} data-value={n}>
          {String(n).padStart(2, "0")}
        </div>
      )),
    [max],
  );

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    switch (e.key) {
      case "ArrowUp":
        select(selected + 1);
        break;

      case "ArrowDown":
        select(selected - 1);
        break;

      case "Home":
        select(0);
        break;

      case "End":
        select(max);
        break;

      default: {
        if (!/^\d$/.test(e.key)) return;

        const now = performance.now();
        const previous =
          now - typed.current.time < TYPE_DELAY
            ? typed.current.digits
            : "";

        const candidate = previous + e.key;

        // If the new number is invalid, start a new sequence.
        typed.current = {
          digits: Number(candidate) <= max ? candidate : e.key,
          time: now,
        };

        select(Number(typed.current.digits));
      }
    }

    e.preventDefault();
  }

  return (
    <div className="text-center">
      <span className="text-sm text-foreground-muted">{label}</span>

      <div
        ref={list}
        className="duration-wheel"
        tabIndex={0}
        role="spinbutton"
        aria-label={label}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={selected}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          const item = target.closest<HTMLElement>("[data-value]");

          if (item) {
            select(Number(item.dataset.value));
          }
        }}
        onScroll={(e) => {
          const next = Math.round(e.currentTarget.scrollTop / ROW_HEIGHT);

          // Programmatic scrolling lands on the controlled value.
          // It therefore won't generate a redundant parent update.
          if (next !== selected) {
            select(next);
          }
        }}
        onKeyDown={handleKeyDown}
      >
        {rows}
      </div>
    </div>
  );
}