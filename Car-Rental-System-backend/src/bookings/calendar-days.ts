const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function utcMidnight(ymd: string): number {
  const [year, month, day] = ymd.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * The calendar date ("YYYY-MM-DD") a client meant, read straight from the text.
 *
 * Bookings are for whole days, and the database columns are `date`. Converting
 * the input to a JavaScript Date first would shift it to the server's time zone
 * ("2030-03-10T00:30:00+03:00" is the 9th in UTC), so the date is taken from the
 * string and never goes through the clock.
 */
export function calendarDate(input: string): string {
  const match = CALENDAR_DATE.exec(input);
  if (!match) {
    throw new Error(`"${input}" is not a valid calendar date`);
  }
  const ymd = match[0];
  const parsed = new Date(utcMidnight(ymd));
  // Date.UTC rolls 2030-02-30 over to March, so check the round trip.
  if (parsed.toISOString().slice(0, 10) !== ymd) {
    throw new Error(`"${input}" is not a valid calendar date`);
  }
  return ymd;
}

/**
 * Whole calendar days from `start` to `end` (both "YYYY-MM-DD"). Zero for the
 * same day, negative when `end` is earlier.
 *
 * Both dates are placed at UTC midnight, which has no daylight saving, so the
 * difference is always an exact multiple of 24 hours. Subtracting local-time
 * instants instead gives 23 or 25 hours across a clock change.
 */
export function calendarDaysBetween(start: string, end: string): number {
  return Math.round((utcMidnight(end) - utcMidnight(start)) / MS_PER_DAY);
}

/** Today's date in UTC, as "YYYY-MM-DD". */
export function todayUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
