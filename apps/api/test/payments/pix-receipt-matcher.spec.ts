import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PendingReconciliationItem } from '../../src/modules/payments/domain/entities';
import {
  formatReceiptReconciliationNote,
  matchPixReceiptToPending,
} from '../../src/modules/payments/domain/services/match-pix-receipt';
import { SandboxPixReceiptExtractor } from '../../src/modules/payments/infra/receipts/pix-receipt-extractors';

function makePending(id: string, customerName: string, grossCents: number): PendingReconciliationItem {
  return {
    payment: {
      id,
      tenantId: 't-1',
      appointmentId: `apt-${id}`,
      method: 'pix' as never,
      channel: 'manual_direct_pix' as never,
      status: 'paid' as never,
      reconciliationStatus: 'pending_review' as never,
      installments: 1,
      grossCents,
      pspFeeCents: 0,
      feeSource: 'none' as never,
      platformFeeCents: 0,
      netCents: grossCents,
      cashTenderedCents: null,
      cashChangeCents: null,
      posTerminalId: null,
      externalAccountId: 'acc-1',
      cashSessionId: null,
      recordedByUserId: null,
      reconciledByUserId: null,
      reconciledAt: null,
      reconciliationNotes: null,
      nsuAuthCode: null,
      receiptUrl: null,
      provider: null,
      providerPaymentId: null,
      idempotencyKey: `key-${id}`,
      paidAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    appointmentStartsAt: new Date(),
    customerName,
    externalAccountLabel: 'Nubank do Almir',
  };
}

describe('WhatsApp Pix Receipt Extraction & Matching', () => {
  it('extracts amount, bank, payer, and E2E ID in Sandbox mode and matches pending Pix with high confidence', async () => {
    const extractor = new SandboxPixReceiptExtractor();
    const extracted = await extractor.extract({
      imageBase64: Buffer.from('Comprovante fake').toString('base64'),
      mimeType: 'image/jpeg',
      caption: 'Comprovante Nubank R$ 50,00 - De: Gabriel Rocha - E18236120202612251400ABC123',
    });

    assert.equal(extracted.provider, 'sandbox');
    assert.equal(extracted.amountCents, 5000);
    assert.equal(extracted.bankName, 'Nubank');
    assert.equal(extracted.payerName, 'Gabriel Rocha');
    assert.equal(extracted.endToEndId, 'E18236120202612251400ABC123');

    const pending = [
      makePending('p1', 'Gabriel Rocha', 5000),
      makePending('p2', 'Diego Cavalcante', 4000),
    ];

    const matched = matchPixReceiptToPending(extracted, pending);
    assert.ok(matched);
    assert.equal(matched.paymentId, 'p1');
    assert.equal(matched.confidence, 'high');

    const note = formatReceiptReconciliationNote(extracted, 'whatsapp');
    assert.ok(note.startsWith('[Comprovante WhatsApp]'));
    assert.ok(note.includes('Banco: Nubank'));
    assert.ok(note.includes('Pagador: Gabriel Rocha'));
    assert.ok(note.includes('R$ 50,00'));
  });

  it('falls back to medium confidence when amount matches a unique pending Pix without payer name', () => {
    const pending = [
      makePending('p1', 'Gabriel Rocha', 5000),
      makePending('p2', 'Diego Cavalcante', 4000),
    ];

    const matched = matchPixReceiptToPending(
      {
        amountCents: 4000,
        paidAtIso: null,
        payerName: null,
        receiverName: null,
        bankName: 'Inter',
        endToEndId: null,
        confidence: 'medium',
        rawText: null,
        provider: 'sandbox',
      },
      pending,
    );

    assert.ok(matched);
    assert.equal(matched.paymentId, 'p2');
    assert.equal(matched.confidence, 'medium');
  });
});
