export const MINUTE_MS = 60_000;
export const DAY_MS = 24 * 60 * MINUTE_MS;

export class SchedulingCalendar {
  private readonly formatter: Intl.DateTimeFormat;

  constructor(timezone: string) {
    this.formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
  }

  localMinute(instant: number): number {
    const parts = this.formatter.formatToParts(instant);
    const value = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value);
    return Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'));
  }

  dayOffsets(day: number): number[] {
    return [...new Set([-DAY_MS, 0, DAY_MS].map((shift) => {
      const instant = day + shift;
      return this.localMinute(instant) - instant;
    }))];
  }

  utcCandidates(localMinute: number, offsets: number[]): number[] {
    return offsets
      .map((offset) => localMinute - offset)
      .filter((instant) => this.localMinute(instant) === localMinute)
      .sort((left, right) => left - right);
  }

  dayStart(isoDate: string): number {
    const day = Date.parse(isoDate);
    const offsets = this.dayOffsets(day);
    const candidates = offsets.map((offset) => day - offset).sort((left, right) => left - right);
    const exact = candidates.find((instant) => this.localMinute(instant) === day);
    if (exact !== undefined) {
      return exact;
    }
    for (let instant = candidates[0]; instant <= candidates.at(-1)!; instant += MINUTE_MS) {
      if (this.localMinute(instant) >= day) {
        return instant;
      }
    }
    return candidates.at(-1)!;
  }
}
