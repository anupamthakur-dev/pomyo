import { formatDate } from "./format-time";

type DateInput = string | number | Date | null | undefined;

export function groupByDate<
  K extends PropertyKey,
  T extends Record<K, DateInput>
>(
  items: readonly T[],
  dateField: K,
  // dateCompare?: Date | null = null
): Map<string, { items: T[] }> {
  const groupedByDate = new Map<string, { items: T[] }>();

  for (const item of items) {
    const rawDate = item[dateField];

    // Option A: Skip items where startedAt is null/undefined
    if (rawDate == null) continue;

    // Option B (Alternative): Group null/undefined under a fallback key instead
    // const dateKey = rawDate != null ? formatDate(rawDate) : "No Date";

    const dateKey = formatDate(rawDate as string |number);

    const group = groupedByDate.get(dateKey);
    if (group) {
      group.items.push(item);
    } else {
      groupedByDate.set(dateKey, { items: [item] });
    }
  }

  return groupedByDate;
}
