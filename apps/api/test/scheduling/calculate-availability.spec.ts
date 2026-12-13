import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AvailabilityDay } from '../../src/modules/scheduling/domain/interfaces/availability-day.interface';
import { calculateAvailability } from '../../src/modules/scheduling/domain/services/calculate-availability';

describe('Scheduling availability', () => {
  const settings = {
    timezone: 'America/Maceio',
    durationMin: 30,
    minNoticeMinutes: 30,
    maxAdvanceDays: 7,
  };
  const day: AvailabilityDay = {
    workingHours: { startTime: '09:00', endTime: '12:00', breakStart: '10:00', breakEnd: '10:30' },
    blocked: [{ startsAt: '2026-12-15T14:00:00.000Z', endsAt: '2026-12-15T14:30:00.000Z' }],
  };
  const date = '2026-12-15';

  it('uses local opening, respects lunch and time off, and allows adjacent bookings', () => {
    const slots = calculateAvailability('professional', date, day, settings, new Date('2026-12-15T11:31:00Z'));
    assert.deepEqual(slots.map((slot) => slot.startsAt), [
      '2026-12-15T12:15:00.000Z',
      '2026-12-15T12:30:00.000Z',
      '2026-12-15T13:30:00.000Z',
      '2026-12-15T14:30:00.000Z',
    ]);
  });

  it('uses tenant days at the UTC date boundary and enforces the advance window', () => {
    const now = new Date('2026-12-16T01:00:00Z');
    const futureDay = { ...day, blocked: [] };
    assert.ok(calculateAvailability('professional', '2026-12-22', futureDay, settings, now).length > 0);
    assert.deepEqual(calculateAvailability('professional', '2026-12-23', futureDay, settings, now), []);
  });

  it('allows a walk-in outside the grid without the notice period', () => {
    const startsAt = '2026-12-15T12:02:30.000Z';
    const slots = calculateAvailability('professional', date, day, settings, new Date(startsAt), startsAt);
    assert.deepEqual(slots.map((slot) => [slot.startsAt, slot.endsAt]), [
      [startsAt, '2026-12-15T12:32:30.000Z'],
    ]);
  });
});
