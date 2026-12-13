import { ReportPeriod } from '../enums';

export interface PeriodWindow {
  rangeStart: Date;
  rangeEnd: Date;
  localYear: number;
  localMonth: number;
  localDay: number;
}

interface LocalDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
}

export function extractLocalDateParts(
  date: Date,
  timezone: string,
): LocalDateParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const read = (type: string): number =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
  };
}

function getTimezoneOffsetMs(referenceUtc: Date, timezone: string): number {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(referenceUtc);
  const read = (type: string): number =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  const asUtcMs = Date.UTC(
    read('year'),
    read('month') - 1,
    read('day'),
    read('hour'),
    read('minute'),
    read('second'),
  );

  return asUtcMs - referenceUtc.getTime();
}

function localWallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timezone: string,
): Date {
  const guessUtc = new Date(
    Date.UTC(year, month - 1, day, hour, minute, second),
  );
  const offsetMs = getTimezoneOffsetMs(guessUtc, timezone);
  return new Date(guessUtc.getTime() - offsetMs);
}

export function resolvePeriodWindow(
  period: ReportPeriod,
  timezone: string,
  referenceDate: Date = new Date(),
): PeriodWindow {
  const local = extractLocalDateParts(referenceDate, timezone);

  if (period === ReportPeriod.DAY) {
    const rangeStart = localWallTimeToUtc(
      local.year,
      local.month,
      local.day,
      0,
      0,
      0,
      timezone,
    );
    const rangeEnd = localWallTimeToUtc(
      local.year,
      local.month,
      local.day + 1,
      0,
      0,
      0,
      timezone,
    );
    return {
      rangeStart,
      rangeEnd,
      localYear: local.year,
      localMonth: local.month,
      localDay: local.day,
    };
  }

  if (period === ReportPeriod.MONTH) {
    const rangeStart = localWallTimeToUtc(
      local.year,
      local.month,
      1,
      0,
      0,
      0,
      timezone,
    );
    const rangeEnd = localWallTimeToUtc(
      local.year,
      local.month + 1,
      1,
      0,
      0,
      0,
      timezone,
    );
    return {
      rangeStart,
      rangeEnd,
      localYear: local.year,
      localMonth: local.month,
      localDay: local.day,
    };
  }

  if (period === ReportPeriod.SEMESTER) {
    const semesterStartMonth = local.month <= 6 ? 1 : 7;
    const rangeStart = localWallTimeToUtc(
      local.year,
      semesterStartMonth,
      1,
      0,
      0,
      0,
      timezone,
    );
    const rangeEnd = localWallTimeToUtc(
      local.year,
      semesterStartMonth + 6,
      1,
      0,
      0,
      0,
      timezone,
    );
    return {
      rangeStart,
      rangeEnd,
      localYear: local.year,
      localMonth: local.month,
      localDay: local.day,
    };
  }

  const rangeStart = localWallTimeToUtc(local.year, 1, 1, 0, 0, 0, timezone);
  const rangeEnd = localWallTimeToUtc(local.year + 1, 1, 1, 0, 0, 0, timezone);
  return {
    rangeStart,
    rangeEnd,
    localYear: local.year,
    localMonth: local.month,
    localDay: local.day,
  };
}
