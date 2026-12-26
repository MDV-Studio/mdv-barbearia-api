import type { ExtractedPixReceipt } from '../ports/pix-receipt-extractor.port';
import type { PendingReconciliationItem } from '../entities';

function normalizeText(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokensMatch(payerName: string | null, customerName: string | null): boolean {
  const payerNorm = normalizeText(payerName);
  const customerNorm = normalizeText(customerName);
  if (!payerNorm || !customerNorm) return false;
  if (payerNorm.includes(customerNorm) || customerNorm.includes(payerNorm)) {
    return true;
  }
  const customerTokens = customerNorm.split(' ').filter((t) => t.length >= 3);
  if (customerTokens.length === 0) return false;
  return customerTokens.some((token) => payerNorm.includes(token));
}

export interface PixReceiptMatchResult {
  paymentId: string;
  appointmentId: string;
  customerName: string | null;
  externalAccountLabel: string | null;
  amountCents: number;
  confidence: 'high' | 'medium';
  reason: string;
}

export function formatReceiptReconciliationNote(
  receipt: ExtractedPixReceipt,
  source: 'whatsapp' | 'manual_upload' = 'whatsapp',
): string {
  const tag = source === 'whatsapp' ? '[Comprovante WhatsApp]' : '[Comprovante Enviado]';
  const parts: string[] = [tag];
  if (receipt.bankName) parts.push(`Banco: ${receipt.bankName}`);
  if (receipt.payerName) parts.push(`Pagador: ${receipt.payerName}`);
  if (receipt.amountCents !== null) {
    parts.push(`Valor: R$ ${(receipt.amountCents / 100).toFixed(2).replace('.', ',')}`);
  }
  if (receipt.endToEndId) parts.push(`E2E: ${receipt.endToEndId}`);
  if (receipt.paidAtIso) parts.push(`Data: ${receipt.paidAtIso.slice(0, 16).replace('T', ' ')}`);
  parts.push(`Leitura: ${receipt.provider === 'gemini_vision' ? 'Gemini Vision' : 'Sandbox'}`);
  return parts.join(' · ');
}

export function matchPixReceiptToPending(
  receipt: ExtractedPixReceipt,
  pendingItems: PendingReconciliationItem[],
): PixReceiptMatchResult | null {
  if (!receipt.amountCents || pendingItems.length === 0) {
    return null;
  }

  const sameAmount = pendingItems.filter(
    (item) => item.payment.grossCents === receipt.amountCents,
  );
  if (sameAmount.length === 0) {
    return null;
  }

  const byName = sameAmount.find((item) =>
    tokensMatch(receipt.payerName, item.customerName),
  );
  if (byName) {
    return {
      paymentId: byName.payment.id,
      appointmentId: byName.payment.appointmentId,
      customerName: byName.customerName,
      externalAccountLabel: byName.externalAccountLabel,
      amountCents: byName.payment.grossCents,
      confidence: 'high',
      reason: 'Valor exato e nome do pagador compatível com o cliente.',
    };
  }

  if (sameAmount.length === 1) {
    const only = sameAmount[0];
    return {
      paymentId: only.payment.id,
      appointmentId: only.payment.appointmentId,
      customerName: only.customerName,
      externalAccountLabel: only.externalAccountLabel,
      amountCents: only.payment.grossCents,
      confidence: 'medium',
      reason: 'Valor exato compatível com único Pix pendente desse valor.',
    };
  }

  return null;
}
