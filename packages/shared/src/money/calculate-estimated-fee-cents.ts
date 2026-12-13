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
