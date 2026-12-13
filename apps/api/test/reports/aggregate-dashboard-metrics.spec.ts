import * as assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import {
  PaymentChannel,
  PaymentMethod,
  ReconciliationStatus,
} from '@mdv-barbearia-api/shared';
import { MetricsSource, ReportPeriod } from '../../src/modules/reports/domain/enums';
import { aggregateDashboardMetrics } from '../../src/modules/reports/domain/services/aggregate-dashboard-metrics';
import { resolvePeriodWindow } from '../../src/modules/reports/domain/services/resolve-period-window';

describe('aggregateDashboardMetrics', () => {
  it('computes unique clients, cuts, net profit in cents, top services and excludes divergent payments', () => {
    const tenantId = randomUUID();
    const profId = randomUUID();
    const customerA = randomUUID();
    const serviceCorte = randomUUID();
    const serviceBarba = randomUUID();

    const referenceDate = new Date('2026-12-09T15:00:00.000Z');
    const timezone = 'America/Maceio';
    const window = resolvePeriodWindow(ReportPeriod.MONTH, timezone, referenceDate);

    const metrics = aggregateDashboardMetrics({
      tenantId,
      professionalId: profId,
      period: ReportPeriod.MONTH,
      timezone,
      window,
      generatedAt: referenceDate,
      source: MetricsSource.LIVE,
      appointments: [
        {
          id: 'appt-1',
          customerId: customerA,
          professionalId: profId,
          startsAt: new Date('2026-12-05T13:00:00.000Z'),
          totalGrossCents: 8500,
          totalDiscountCents: 500,
          manualDiscountCents: 0,
          items: [
            {
              serviceId: serviceCorte,
              serviceName: 'Corte Degradê',
              priceGrossCents: 5000,
              priceNetCents: 4500,
            },
            {
              serviceId: serviceBarba,
              serviceName: 'Barba',
              priceGrossCents: 3500,
              priceNetCents: 3500,
            },
          ],
        },
        {
          id: 'appt-2',
          customerId: customerA,
          professionalId: profId,
          startsAt: new Date('2026-12-09T14:00:00.000Z'),
          totalGrossCents: 5000,
          totalDiscountCents: 0,
          manualDiscountCents: 0,
          items: [
            {
              serviceId: serviceCorte,
              serviceName: 'Corte Degradê',
              priceGrossCents: 5000,
              priceNetCents: 5000,
            },
          ],
        },
        {
          id: 'appt-3',
          customerId: null,
          professionalId: profId,
          startsAt: new Date('2026-12-09T16:00:00.000Z'),
          totalGrossCents: 5000,
          totalDiscountCents: 0,
          manualDiscountCents: 500,
          items: [
            {
              serviceId: serviceCorte,
              serviceName: 'Corte Degradê',
              priceGrossCents: 5000,
              priceNetCents: 4500,
            },
          ],
        },
      ],
      payments: [
        {
          id: 'pay-1',
          appointmentId: 'appt-1',
          channel: PaymentChannel.ONLINE_PSP,
          method: PaymentMethod.PIX,
          reconciliationStatus: ReconciliationStatus.AUTO_RECONCILED,
          grossCents: 8000,
          pspFeeCents: 80,
          platformFeeCents: 0,
          netCents: 7920,
          paidAt: new Date('2026-12-05T13:05:00.000Z'),
        },
        {
          id: 'pay-2',
          appointmentId: 'appt-2',
          channel: PaymentChannel.MANUAL_DIRECT_PIX,
          method: PaymentMethod.PIX,
          reconciliationStatus: ReconciliationStatus.PENDING_REVIEW,
          grossCents: 5000,
          pspFeeCents: 0,
          platformFeeCents: 0,
          netCents: 5000,
          paidAt: new Date('2026-12-09T14:30:00.000Z'),
        },
        {
          id: 'pay-3',
          appointmentId: 'appt-3',
          channel: PaymentChannel.POS_MANUAL,
          method: PaymentMethod.CREDIT_CARD,
          reconciliationStatus: ReconciliationStatus.RECONCILED,
          grossCents: 4500,
          pspFeeCents: 157,
          platformFeeCents: 0,
          netCents: 4343,
          paidAt: new Date('2026-12-09T16:30:00.000Z'),
        },
        {
          id: 'pay-divergent',
          appointmentId: 'appt-3',
          channel: PaymentChannel.MANUAL_DIRECT_PIX,
          method: PaymentMethod.PIX,
          reconciliationStatus: ReconciliationStatus.DIVERGENT,
          grossCents: 9999,
          pspFeeCents: 0,
          platformFeeCents: 0,
          netCents: 9999,
          paidAt: new Date('2026-12-09T16:35:00.000Z'),
        },
      ],
    });

    assert.equal(metrics.summary.clientsServedCount, 2);
    assert.equal(metrics.summary.appointmentsCompletedCount, 3);
    assert.equal(metrics.summary.cutsCount, 4);
    assert.equal(metrics.summary.grossRevenueCents, 17500);
    assert.equal(metrics.summary.discountsCents, 1000);
    assert.equal(metrics.summary.feesCents, 237);
    assert.equal(metrics.summary.netProfitCents, 17263);
    assert.equal(metrics.summary.pendingReviewCents, 5000);

    assert.equal(metrics.topServices.length, 2);
    assert.equal(metrics.topServices[0].serviceName, 'Corte Degradê');
    assert.equal(metrics.topServices[0].quantitySold, 3);
    assert.equal(metrics.topServices[0].sharePercent, 75);
    assert.equal(metrics.topServices[1].serviceName, 'Barba');
    assert.equal(metrics.topServices[1].quantitySold, 1);
    assert.equal(metrics.topServices[1].sharePercent, 25);

    assert.equal(metrics.timeline.length, 31);
    const dec9Bucket = metrics.timeline.find((p) => p.bucket === '2026-12-09');
    assert.equal(dec9Bucket?.clientsServedCount, 2);
    assert.equal(dec9Bucket?.cutsCount, 2);
    assert.equal(dec9Bucket?.netProfitCents, 9343);
  });

  it('builds 6 buckets for semester and 12 buckets for year', () => {
    const referenceDate = new Date('2026-12-09T15:00:00.000Z');
    const timezone = 'America/Maceio';

    const semesterWindow = resolvePeriodWindow(
      ReportPeriod.SEMESTER,
      timezone,
      referenceDate,
    );
    const semester = aggregateDashboardMetrics({
      tenantId: randomUUID(),
      professionalId: null,
      period: ReportPeriod.SEMESTER,
      timezone,
      window: semesterWindow,
      appointments: [],
      payments: [],
      generatedAt: referenceDate,
      source: MetricsSource.CACHE,
    });
    assert.equal(semester.timeline.length, 6);
    assert.equal(semester.timeline[0].bucket, '2026-07');
    assert.equal(semester.timeline[5].bucket, '2026-12');

    const yearWindow = resolvePeriodWindow(
      ReportPeriod.YEAR,
      timezone,
      referenceDate,
    );
    const year = aggregateDashboardMetrics({
      tenantId: randomUUID(),
      professionalId: null,
      period: ReportPeriod.YEAR,
      timezone,
      window: yearWindow,
      appointments: [],
      payments: [],
      generatedAt: referenceDate,
      source: MetricsSource.CACHE,
    });
    assert.equal(year.timeline.length, 12);
    assert.equal(year.timeline[0].bucket, '2026-01');
    assert.equal(year.timeline[11].bucket, '2026-12');
  });
});
