export const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function isDateKey(value: string | null | undefined): value is string {
  if (!value || !DATE_KEY_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export function parseDateKey(value: string): Date | null {
  if (!isDateKey(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateKey(value: string, options?: Intl.DateTimeFormatOptions): string {
  const date = parseDateKey(value);
  if (!date) return value;
  return date.toLocaleDateString("en-US", options ?? { month: "short", day: "2-digit", year: "numeric" });
}

export function formatMonthLabel(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

export function startOfMonth(year: number, monthIndex: number): Date {
  return new Date(year, monthIndex, 1);
}

export function endOfMonth(year: number, monthIndex: number): Date {
  return new Date(year, monthIndex + 1, 0);
}

export function addMonths(year: number, monthIndex: number, delta: number): { year: number; monthIndex: number } {
  const date = new Date(year, monthIndex + delta, 1);
  return { year: date.getFullYear(), monthIndex: date.getMonth() };
}

export function addDays(dateKey: string, delta: number): string {
  const date = parseDateKey(dateKey) ?? new Date();
  date.setDate(date.getDate() + delta);
  return toDateKey(date);
}

/**
 * Adds calendar months while keeping the original day-of-month when possible.
 * Months that are too short clamp to their last valid day, e.g. Jan 31 -> Feb 28/29.
 * Pass `preferredDay` to restore the intended day for recurring chains, e.g.
 * Feb 28 + 1 month with preferredDay 31 -> Mar 31.
 */
export function addMonthsClamped(dateKey: string, delta: number, preferredDay?: number): string {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;

  const target = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const day =
    preferredDay !== undefined &&
    Number.isInteger(preferredDay) &&
    preferredDay >= 1 &&
    preferredDay <= 31
      ? preferredDay
      : date.getDate();
  return toDateKey(new Date(target.getFullYear(), target.getMonth(), Math.min(day, lastDay)));
}

export function startOfWeek(dateKey: string): string {
  const date = parseDateKey(dateKey) ?? new Date();
  const day = date.getDay(); // 0 Sun
  date.setDate(date.getDate() - day);
  return toDateKey(date);
}

export function getMonthGrid(year: number, monthIndex: number): Date[] {
  const first = startOfMonth(year, monthIndex);
  const last = endOfMonth(year, monthIndex);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - first.getDay());
  const gridEnd = new Date(last);
  gridEnd.setDate(last.getDate() + (6 - last.getDay()));

  const days: Date[] = [];
  const cursor = new Date(gridStart);
  while (cursor <= gridEnd) {
    days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

export function getWeekDays(dateKey: string): string[] {
  const start = startOfWeek(dateKey);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function compareDateKeys(a: string, b: string): number {
  return a.localeCompare(b);
}

export function isPastDateKey(value: string, today = todayKey()): boolean {
  return compareDateKeys(value, today) < 0;
}

export function isTodayDateKey(value: string, today = todayKey()): boolean {
  return value === today;
}

export function isWithinNextDays(value: string, days: number, today = todayKey()): boolean {
  if (compareDateKeys(value, today) < 0) return false;
  const limit = parseDateKey(today) ?? new Date();
  limit.setDate(limit.getDate() + days);
  return compareDateKeys(value, toDateKey(limit)) <= 0;
}
