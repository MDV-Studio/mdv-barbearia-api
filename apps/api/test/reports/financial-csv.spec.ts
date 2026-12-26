import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PaymentChannel, PaymentMethod } from '@mdv-barbearia-api/shared';
import { MetricsSource, ReportPeriod } from '../../src/modules/reports/domain/enums';
import {
  formatFinancialMetricsCsv,
  sanitizeCsvCell,
} from '../../src/modules/reports/domain/services/format-financial-csv';

describe('Financial CSV Export (SPEC-financial-reporting)', () => {
  it('neutralizes spreadsheet formula prefixes and quotes special characters', () => {
    assert.equal(sanitizeCsvCell('=CMD|"/c calc"!A0'), '"\'=CMD|""/c calc""!A0"');
    assert.equal(sanitizeCsvCell('+SUM(A1:A2)'), "'+SUM(A1:A2)");
    assert.equal(sanitizeCsvCell('-100'), "'-100");
    assert.equal(sanitizeCsvCell('@evil'), "'@evil");
    assert.equal(sanitizeCsvCell('Corte;Barba'), '"Corte;Barba"');
  });

  it('reconciles summary, channel, method, and service rows with dashboard metrics', () => {
    const csv = formatFinancialMetricsCsv({
      tenantId: '11111111-1111-4111-8111-111111111111',
      professionalId: null,
      period: ReportPeriod.MONTH,
      timezone: 'America/Maceio',
      rangeStart: '2026-12-01T03:00:00.000Z',
      rangeEnd: '2027-01-01T03:00:00.000Z',
      generatedAt: '2026-12-25T12:00:00.000Z',
      source: MetricsSource.LIVE,
      summary: {
        clientsServedCount: 3,
        appointmentsCompletedCount: 4,
        cutsCount: 5,
        grossRevenueCents: 25000,
        discountsCents: 1500,
        feesCents: 450,
        netProfitCents: 24550,
        pendingReviewCents: 5000,
        averageTicketCents: 6250,
      },
      timeline: [],
      topServices: [
        {
          serviceId: 's1',
          serviceName: '=Corte Especial',
          quantitySold: 5,
          grossRevenueCents: 25000,
          netRevenueCents: 23500,
          sharePercent: 100,
        },
      ],
      revenueByChannel: [
        {
          channel: PaymentChannel.POS_MANUAL,
          paymentsCount: 3,
          grossRevenueCents: 20000,
          feesCents: 450,
          netProfitCents: 19550,
        },
      ],
      revenueByMethod: [
        {
          method: PaymentMethod.CREDIT_CARD,
          paymentsCount: 3,
          grossRevenueCents: 20000,
          netProfitCents: 19550,
        },
      ],
    });

    assert.ok(csv.startsWith('\uFEFFsecao;chave;descricao'));
    assert.ok(csv.includes('resumo;month;'));
    assert.ok(csv.includes(';250.00;15.00;4.50;245.50;50.00'));
    assert.ok(csv.includes("servico;s1;'=Corte Especial;5;250.00;15.00;0.00;235.00;0.00"));
  });
});
