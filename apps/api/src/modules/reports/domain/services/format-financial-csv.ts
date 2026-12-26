import type { BarberDashboardMetrics } from '../interfaces';

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: string | number): string {
  const raw = String(value);
  const neutralized = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n;]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function formatCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function formatFinancialMetricsCsv(
  metrics: BarberDashboardMetrics,
): string {
  const lines: string[] = [];
  const pushRow = (cells: (string | number)[]) => {
    lines.push(cells.map(sanitizeCsvCell).join(';'));
  };

  pushRow(['secao', 'chave', 'descricao', 'quantidade', 'bruto_brl', 'descontos_brl', 'taxas_brl', 'liquido_brl', 'pendente_conferencia_brl']);

  pushRow([
    'resumo',
    metrics.period,
    `${metrics.rangeStart}..${metrics.rangeEnd}`,
    metrics.summary.appointmentsCompletedCount,
    formatCents(metrics.summary.grossRevenueCents),
    formatCents(metrics.summary.discountsCents),
    formatCents(metrics.summary.feesCents),
    formatCents(metrics.summary.netProfitCents),
    formatCents(metrics.summary.pendingReviewCents),
  ]);

  for (const ch of metrics.revenueByChannel) {
    pushRow([
      'canal',
      ch.channel,
      ch.channel,
      ch.paymentsCount,
      formatCents(ch.grossRevenueCents),
      '0.00',
      formatCents(ch.feesCents),
      formatCents(ch.netProfitCents),
      '0.00',
    ]);
  }

  for (const method of metrics.revenueByMethod) {
    pushRow([
      'metodo',
      method.method,
      method.method,
      method.paymentsCount,
      formatCents(method.grossRevenueCents),
      '0.00',
      '0.00',
      formatCents(method.netProfitCents),
      '0.00',
    ]);
  }

  for (const service of metrics.topServices) {
    pushRow([
      'servico',
      service.serviceId,
      service.serviceName,
      service.quantitySold,
      formatCents(service.grossRevenueCents),
      formatCents(service.grossRevenueCents - service.netRevenueCents),
      '0.00',
      formatCents(service.netRevenueCents),
      '0.00',
    ]);
  }

  for (const point of metrics.timeline) {
    pushRow([
      'serie',
      point.bucket,
      point.label,
      point.cutsCount,
      formatCents(point.grossRevenueCents),
      '0.00',
      '0.00',
      formatCents(point.netProfitCents),
      '0.00',
    ]);
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
