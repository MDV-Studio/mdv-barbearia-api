export const DiscountSkippedReason = {
  PROMO_ATIVA: 'PROMO_ATIVA',
  MODO_NAO_ELEGIVEL: 'MODO_NAO_ELEGIVEL',
  CANAL_NAO_ELEGIVEL: 'CANAL_NAO_ELEGIVEL',
  METODO_NAO_ELEGIVEL: 'METODO_NAO_ELEGIVEL',
  SEM_DESCONTO_CONFIGURADO: 'SEM_DESCONTO_CONFIGURADO',
  SERVICO_EXTRA_LOCAL: 'SERVICO_EXTRA_LOCAL',
} as const;

export type DiscountSkippedReason =
  (typeof DiscountSkippedReason)[keyof typeof DiscountSkippedReason];
