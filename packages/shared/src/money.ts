/**
 * Formata um valor inteiro em centavos para Real Brasileiro (ex.: 4500 -> "R$ 45,00").
 */
export function formatBRL(cents: number): string {
  if (!Number.isInteger(cents)) {
    throw new RangeError(`Expected integer cents, received: ${cents}`);
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

/**
 * Calcula a taxa estimada em centavos para maquinetas manuais (RN25).
 * Arredonda para o centavo mais próximo no custo da taxa da adquirente.
 */
export function calculateEstimatedFeeCents(
  grossCents: number,
  feePercent: number,
  fixedFeeCents = 0,
): number {
  if (!Number.isInteger(grossCents) || grossCents < 0) {
    throw new RangeError(`Invalid grossCents: ${grossCents}`);
  }
  if (!Number.isInteger(fixedFeeCents) || fixedFeeCents < 0) {
    throw new RangeError(`Invalid fixedFeeCents: ${fixedFeeCents}`);
  }
  const variableFee = Math.round((grossCents * feePercent) / 100);
  return Math.min(grossCents, variableFee + fixedFeeCents);
}
