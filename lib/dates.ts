export const DEFAULT_REFERENCE_DATE = "2025-10-27";

export type RelativeRangePreset =
  | "last_week"
  | "this_month"
  | "last_month"
  | "all_data";

export interface DateRange {
  start: string;
  end: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function inRange(date: string, start: string, end: string): boolean {
  return date >= start && date <= end;
}

function toUtcDate(isoDate: string): Date {
  if (!isValidIsoDate(isoDate)) {
    throw new Error(`Invalid ISO date (expected YYYY-MM-DD): ${isoDate}`);
  }
  return new Date(`${isoDate}T00:00:00Z`);
}

function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Resolves a relative period label to exact inclusive YYYY-MM-DD dates
 * following date-rules.md (weeks start Monday, end Sunday).
 */
export function resolveRelativeRange(
  preset: RelativeRangePreset,
  referenceDate: string = DEFAULT_REFERENCE_DATE
): DateRange {
  const ref = toUtcDate(referenceDate);

  if (preset === "all_data") {
    return { start: "2025-05-01", end: "2025-10-31" };
  }

  if (preset === "last_week") {
    // JS getUTCDay(): Sunday=0, Monday=1 ... Saturday=6
    // Convert so Monday=0 ... Sunday=6
    const daysSinceMonday = (ref.getUTCDay() + 6) % 7;
    const currentWeekMonday = new Date(ref);
    currentWeekMonday.setUTCDate(ref.getUTCDate() - daysSinceMonday);

    const lastWeekStart = new Date(currentWeekMonday);
    lastWeekStart.setUTCDate(currentWeekMonday.getUTCDate() - 7);

    const lastWeekEnd = new Date(lastWeekStart);
    lastWeekEnd.setUTCDate(lastWeekStart.getUTCDate() + 6);

    return {
      start: formatUtcDate(lastWeekStart),
      end: formatUtcDate(lastWeekEnd),
    };
  }

  if (preset === "this_month") {
    const start = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), 1));
    return { start: formatUtcDate(start), end: formatUtcDate(ref) };
  }

  // last_month
  const start = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() - 1, 1));
  const end = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), 0));
  return { start: formatUtcDate(start), end: formatUtcDate(end) };
}
