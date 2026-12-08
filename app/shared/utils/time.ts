// Dates as the pages write them. Pure, so the server and the browser render the same words.

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

/**
 * A calendar date written out in words, with no time zone involved (it's a date, not a moment).
 * @param iso - The date, as YYYY-MM-DD.
 * @returns "November 25, 2026".
 * @throws Error if it isn't a calendar date: the value is a constant, so a typo should fail the build.
 */
export function formatCalendarDate(iso: string): string {
  const [, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) ?? [];
  const name = MONTH_NAMES[Number(month) - 1];
  if (!year || !day || !name || Number(day) < 1 || Number(day) > 31) {
    throw new Error(`Not a calendar date: ${iso}`);
  }
  return `${name} ${Number(day)}, ${year}`;
}
