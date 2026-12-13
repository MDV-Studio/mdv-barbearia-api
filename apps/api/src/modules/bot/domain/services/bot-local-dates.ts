const DAY_MS = 86_400_000;

export function botLocalDates(now: Date, timezone: string): string[] {
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const parts = format.formatToParts(now);
  const value = (field: Intl.DateTimeFormatPartTypes) => Number(parts.find(({ type }) => type === field)?.value);
  const first = Date.UTC(value('year'), value('month') - 1, value('day'));
  return Array.from({ length: 7 }, (_, offset) => new Date(first + offset * DAY_MS).toISOString().slice(0, 10));
}
