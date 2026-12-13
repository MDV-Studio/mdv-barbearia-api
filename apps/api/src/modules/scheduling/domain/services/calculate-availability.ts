import type { AvailabilityDay } from '../interfaces/availability-day.interface';
import type { AvailabilitySettings } from '../interfaces/availability-settings.interface';
import type { AvailabilitySlot } from '../interfaces/availability-slot.interface';
import { DAY_MS, MINUTE_MS, SchedulingCalendar } from './scheduling-calendar';

const SLOT_STEP_MINUTES = 15;

function minuteOfDay(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function calculateAvailability(
  professionalId: string,
  date: string,
  day: AvailabilityDay,
  settings: AvailabilitySettings,
  now: Date,
  walkInStart?: string,
): AvailabilitySlot[] {
  if (!day.workingHours) {
    return [];
  }
  const calendar = new SchedulingCalendar(settings.timezone);
  const localDay = Date.parse(date);
  const today = Math.floor(calendar.localMinute(now.getTime()) / DAY_MS) * DAY_MS;
  if (localDay < today || localDay > today + settings.maxAdvanceDays * DAY_MS) {
    return [];
  }

  const { startTime, endTime, breakStart, breakEnd } = day.workingHours;
  const opens = minuteOfDay(startTime);
  const closes = minuteOfDay(endTime);
  const breakOpens = breakStart ? minuteOfDay(breakStart) : closes;
  const breakCloses = breakEnd ? minuteOfDay(breakEnd) : closes;
  const earliestStart = walkInStart ? Number.NEGATIVE_INFINITY : now.getTime() + settings.minNoticeMinutes * MINUTE_MS;
  const duration = settings.durationMin * MINUTE_MS;
  const offsets = calendar.dayOffsets(localDay);
  const blocked = day.blocked.map(({ startsAt, endsAt }) => [Date.parse(startsAt), Date.parse(endsAt)]);
  const slots: AvailabilitySlot[] = [];

  const starts = walkInStart
    ? [Date.parse(walkInStart)]
    : Array.from({ length: Math.ceil((closes - opens) / SLOT_STEP_MINUTES) }, (_, index) =>
      calendar.utcCandidates(localDay + (opens + index * SLOT_STEP_MINUTES) * MINUTE_MS, offsets),
    ).flat();
  for (const startsAt of starts) {
    const minute = (calendar.localMinute(startsAt) - localDay) / MINUTE_MS;
    const endsAt = startsAt + duration;
    const localEndMinute = (calendar.localMinute(endsAt - 1) - localDay) / MINUTE_MS + 1;
    const overlapsBreak = minute < breakCloses && localEndMinute > breakOpens;
    const overlapsBlocked = blocked.some(([start, end]) => startsAt < end && endsAt > start);
    if (minute < opens || minute >= closes || startsAt < earliestStart ||
        localEndMinute > closes || overlapsBreak || overlapsBlocked) {
      continue;
    }

    slots.push({
      professionalId,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
    });
  }
  return slots.sort((left, right) => left.startsAt.localeCompare(right.startsAt));
}
