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
