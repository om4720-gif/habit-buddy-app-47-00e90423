const two = (n: number) => String(n).padStart(2, "0");

/** A local calendar day as YYYY-MM-DD, the form Ritual stores days in. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Whole days from today to `key`: 0 today, negative when past. */
export function daysUntil(key: string, now: Date = new Date()): number {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((fromDayKey(key).getTime() - start) / 86_400_000);
}

export function dueLabel(key: string, now: Date = new Date()): string {
  const days = daysUntil(key, now);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  if (days < 0) return `${-days} days ago`;
  return `In ${days} days`;
}

/** The last `count` days, oldest first, ending today. */
export function lastDays(count: number, now: Date = new Date()): Date[] {
  return Array.from({ length: count }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (count - 1 - i)));
}
