import {
  ReconciliationStatus,
  type PaymentChannel,
  type PaymentMethod,
} from '@mdv-barbearia-api/shared';
import { MetricsSource, ReportPeriod } from '../enums';
import type {
  BarberDashboardMetrics,
  ChannelRevenueMetric,
  DashboardTimelinePoint,
  MethodRevenueMetric,
  RawCompletedAppointment,
  RawPaidPayment,
  TopServiceMetric,
} from '../interfaces';
import {
  extractLocalDateParts,
  type PeriodWindow,
} from './resolve-period-window';

const MONTH_SHORT_LABELS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export interface AggregateDashboardMetricsInput {
  tenantId: string;
  professionalId: string | null;
  period: ReportPeriod;
  timezone: string;
  window: PeriodWindow;
  appointments: readonly RawCompletedAppointment[];
  payments: readonly RawPaidPayment[];
  generatedAt: Date;
  source: MetricsSource;
}

interface TimelineBucketAccumulator {
  bucket: string;
  label: string;
  clientKeys: Set<string>;
  cutsCount: number;
  grossRevenueCents: number;
  netProfitCents: number;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function createInitialBuckets(
  period: ReportPeriod,
  window: PeriodWindow,
): Map<string, TimelineBucketAccumulator> {
  const buckets = new Map<string, TimelineBucketAccumulator>();

  if (period === ReportPeriod.DAY) {
    for (let hour = 8; hour <= 21; hour += 1) {
      const key = `${pad2(hour)}:00`;
      buckets.set(key, {
        bucket: key,
        label: key,
        clientKeys: new Set(),
        cutsCount: 0,
        grossRevenueCents: 0,
        netProfitCents: 0,
      });
    }
    return buckets;
  }

  if (period === ReportPeriod.MONTH) {
    const daysInMonth = new Date(
      Date.UTC(window.localYear, window.localMonth, 0),
    ).getUTCDate();

    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = `${window.localYear}-${pad2(window.localMonth)}-${pad2(day)}`;
      buckets.set(key, {
        bucket: key,
        label: `${pad2(day)}/${pad2(window.localMonth)}`,
        clientKeys: new Set(),
        cutsCount: 0,
        grossRevenueCents: 0,
        netProfitCents: 0,
      });
    }
    return buckets;
  }

  if (period === ReportPeriod.SEMESTER) {
    const startMonth = window.localMonth <= 6 ? 1 : 7;
    for (let offset = 0; offset < 6; offset += 1) {
      const month = startMonth + offset;
      const key = `${window.localYear}-${pad2(month)}`;
      buckets.set(key, {
        bucket: key,
        label: `${MONTH_SHORT_LABELS[month - 1]}/${window.localYear}`,
        clientKeys: new Set(),
        cutsCount: 0,
        grossRevenueCents: 0,
        netProfitCents: 0,
      });
    }
    return buckets;
  }

  for (let month = 1; month <= 12; month += 1) {
    const key = `${window.localYear}-${pad2(month)}`;
    buckets.set(key, {
      bucket: key,
      label: `${MONTH_SHORT_LABELS[month - 1]}/${window.localYear}`,
      clientKeys: new Set(),
      cutsCount: 0,
      grossRevenueCents: 0,
      netProfitCents: 0,
    });
  }

  return buckets;
}

function resolveBucketKey(
  date: Date,
  period: ReportPeriod,
  timezone: string,
): { bucket: string; label: string } {
  const local = extractLocalDateParts(date, timezone);

  if (period === ReportPeriod.DAY) {
    const key = `${pad2(local.hour)}:00`;
    return { bucket: key, label: key };
  }

  if (period === ReportPeriod.MONTH) {
    return {
      bucket: `${local.year}-${pad2(local.month)}-${pad2(local.day)}`,
      label: `${pad2(local.day)}/${pad2(local.month)}`,
    };
  }

  return {
    bucket: `${local.year}-${pad2(local.month)}`,
    label: `${MONTH_SHORT_LABELS[local.month - 1]}/${local.year}`,
  };
}

export function aggregateDashboardMetrics(
  input: AggregateDashboardMetricsInput,
): BarberDashboardMetrics {
  const {
    tenantId,
    professionalId,
    period,
    timezone,
    window,
    appointments,
    payments,
    generatedAt,
    source,
  } = input;

  const uniqueClients = new Set<string>();
  const buckets = createInitialBuckets(period, window);
  const serviceMap = new Map<
    string,
    {
      serviceId: string;
      serviceName: string;
      quantitySold: number;
      grossRevenueCents: number;
      netRevenueCents: number;
    }
  >();

  let cutsCount = 0;
  let discountsCents = 0;

  for (const appointment of appointments) {
    const clientKey = appointment.customerId ?? `walkin:${appointment.id}`;
    uniqueClients.add(clientKey);
    discountsCents +=
      appointment.totalDiscountCents + appointment.manualDiscountCents;

    const { bucket, label } = resolveBucketKey(
      appointment.startsAt,
      period,
      timezone,
    );
    const acc = buckets.get(bucket) ?? {
      bucket,
      label,
      clientKeys: new Set<string>(),
      cutsCount: 0,
      grossRevenueCents: 0,
      netProfitCents: 0,
    };

    acc.clientKeys.add(clientKey);
    acc.cutsCount += appointment.items.length;
    buckets.set(bucket, acc);

    for (const item of appointment.items) {
      cutsCount += 1;
      const existing = serviceMap.get(item.serviceId);
      if (existing) {
        existing.quantitySold += 1;
        existing.grossRevenueCents += item.priceGrossCents;
        existing.netRevenueCents += item.priceNetCents;
      } else {
        serviceMap.set(item.serviceId, {
          serviceId: item.serviceId,
          serviceName: item.serviceName,
          quantitySold: 1,
          grossRevenueCents: item.priceGrossCents,
          netRevenueCents: item.priceNetCents,
        });
      }
    }
  }

  const channelMap = new Map<PaymentChannel, ChannelRevenueMetric>();
  const methodMap = new Map<PaymentMethod, MethodRevenueMetric>();

  let grossRevenueCents = 0;
  let feesCents = 0;
  let netProfitCents = 0;
  let pendingReviewCents = 0;

  for (const payment of payments) {
    if (payment.reconciliationStatus === ReconciliationStatus.DIVERGENT) {
      continue;
    }

    const totalFee = payment.pspFeeCents + payment.platformFeeCents;
    grossRevenueCents += payment.grossCents;
    feesCents += totalFee;
    netProfitCents += payment.netCents;

    if (payment.reconciliationStatus === ReconciliationStatus.PENDING_REVIEW) {
      pendingReviewCents += payment.grossCents;
    }

    const { bucket, label } = resolveBucketKey(payment.paidAt, period, timezone);
    const acc = buckets.get(bucket) ?? {
      bucket,
      label,
      clientKeys: new Set<string>(),
      cutsCount: 0,
      grossRevenueCents: 0,
      netProfitCents: 0,
    };

    acc.grossRevenueCents += payment.grossCents;
    acc.netProfitCents += payment.netCents;
    buckets.set(bucket, acc);

    const existingChannel = channelMap.get(payment.channel);
    if (existingChannel) {
      existingChannel.paymentsCount += 1;
      existingChannel.grossRevenueCents += payment.grossCents;
      existingChannel.feesCents += totalFee;
      existingChannel.netProfitCents += payment.netCents;
    } else {
      channelMap.set(payment.channel, {
        channel: payment.channel,
        paymentsCount: 1,
        grossRevenueCents: payment.grossCents,
        feesCents: totalFee,
        netProfitCents: payment.netCents,
      });
    }

    const existingMethod = methodMap.get(payment.method);
    if (existingMethod) {
      existingMethod.paymentsCount += 1;
      existingMethod.grossRevenueCents += payment.grossCents;
      existingMethod.netProfitCents += payment.netCents;
    } else {
      methodMap.set(payment.method, {
        method: payment.method,
        paymentsCount: 1,
        grossRevenueCents: payment.grossCents,
        netProfitCents: payment.netCents,
      });
    }
  }

  const appointmentsCompletedCount = appointments.length;
  const averageTicketCents =
    appointmentsCompletedCount > 0
      ? Math.round(grossRevenueCents / appointmentsCompletedCount)
      : 0;

  const timeline: DashboardTimelinePoint[] = [...buckets.values()]
    .sort((a, b) => a.bucket.localeCompare(b.bucket))
    .map((entry) => ({
      bucket: entry.bucket,
      label: entry.label,
      clientsServedCount: entry.clientKeys.size,
      cutsCount: entry.cutsCount,
      grossRevenueCents: entry.grossRevenueCents,
      netProfitCents: entry.netProfitCents,
    }));

  const topServices: TopServiceMetric[] = [...serviceMap.values()]
    .sort(
      (a, b) =>
        b.quantitySold - a.quantitySold ||
        b.netRevenueCents - a.netRevenueCents,
    )
    .map((entry) => ({
      ...entry,
      sharePercent:
        cutsCount > 0
          ? Number(((entry.quantitySold / cutsCount) * 100).toFixed(2))
          : 0,
    }));

  const revenueByChannel = [...channelMap.values()].sort(
    (a, b) => b.grossRevenueCents - a.grossRevenueCents,
  );

  const revenueByMethod = [...methodMap.values()].sort(
    (a, b) => b.grossRevenueCents - a.grossRevenueCents,
  );

  return {
    tenantId,
    professionalId,
    period,
    timezone,
    rangeStart: window.rangeStart.toISOString(),
    rangeEnd: window.rangeEnd.toISOString(),
    generatedAt: generatedAt.toISOString(),
    source,
    summary: {
      clientsServedCount: uniqueClients.size,
      appointmentsCompletedCount,
      cutsCount,
      grossRevenueCents,
      discountsCents,
      feesCents,
      netProfitCents,
      pendingReviewCents,
      averageTicketCents,
    },
    timeline,
    topServices,
    revenueByChannel,
    revenueByMethod,
  };
}
