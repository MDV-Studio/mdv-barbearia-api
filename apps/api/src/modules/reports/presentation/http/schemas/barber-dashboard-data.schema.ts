import { PaymentChannel, PaymentMethod } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { MetricsSource, ReportPeriod } from '../../../domain/enums';

export const barberDashboardDataSchema = z.object({
  tenantId: z.string().uuid(),
  professionalId: z.string().uuid().nullable(),
  period: z.enum([
    ReportPeriod.DAY,
    ReportPeriod.MONTH,
    ReportPeriod.SEMESTER,
    ReportPeriod.YEAR,
  ]),
  timezone: z.string(),
  rangeStart: z.string().datetime(),
  rangeEnd: z.string().datetime(),
  generatedAt: z.string().datetime(),
  source: z.enum([MetricsSource.CACHE, MetricsSource.LIVE]),
  summary: z.object({
    clientsServedCount: z.number().int().nonnegative(),
    appointmentsCompletedCount: z.number().int().nonnegative(),
    cutsCount: z.number().int().nonnegative(),
    grossRevenueCents: z.number().int(),
    discountsCents: z.number().int(),
    feesCents: z.number().int(),
    netProfitCents: z.number().int(),
    pendingReviewCents: z.number().int(),
    averageTicketCents: z.number().int(),
  }),
  timeline: z.array(
    z.object({
      bucket: z.string(),
      label: z.string(),
      clientsServedCount: z.number().int().nonnegative(),
      cutsCount: z.number().int().nonnegative(),
      grossRevenueCents: z.number().int(),
      netProfitCents: z.number().int(),
    }),
  ),
  topServices: z.array(
    z.object({
      serviceId: z.string().uuid(),
      serviceName: z.string(),
      quantitySold: z.number().int().nonnegative(),
      grossRevenueCents: z.number().int(),
      netRevenueCents: z.number().int(),
      sharePercent: z.number().min(0).max(100),
    }),
  ),
  revenueByChannel: z.array(
    z.object({
      channel: z.enum(
        Object.values(PaymentChannel) as [PaymentChannel, ...PaymentChannel[]],
      ),
      paymentsCount: z.number().int().nonnegative(),
      grossRevenueCents: z.number().int(),
      feesCents: z.number().int(),
      netProfitCents: z.number().int(),
    }),
  ),
  revenueByMethod: z.array(
    z.object({
      method: z.enum(
        Object.values(PaymentMethod) as [PaymentMethod, ...PaymentMethod[]],
      ),
      paymentsCount: z.number().int().nonnegative(),
      grossRevenueCents: z.number().int(),
      netProfitCents: z.number().int(),
    }),
  ),
});

export type BarberDashboardData = z.infer<typeof barberDashboardDataSchema>;
