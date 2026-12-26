import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FeeSource,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
  ReconciliationStatus,
} from '@mdv-barbearia-api/shared';
import type { PendingReconciliationItem } from '../../src/modules/payments/domain/entities';
import {
  matchBankStatementToPending,
  parseBankStatement,
} from '../../src/modules/payments/domain/services/bank-statement-reconciler';
import { GenerateStaticPixPayloadCommand } from '../../src/modules/pos/application/commands';
import { GenerateExternalAccountPixPayloadUseCase } from '../../src/modules/pos/application/use-cases';
import {
  crc16Ccitt,
  generateStaticPixBrCode,
  maskPixKey,
} from '../../src/modules/pos/domain/services/pix-br-code';
import type { UnitOfWork } from '../../src/shared/domain/ports';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const ACCOUNT_ID = '22222222-2222-4222-8222-222222222222';

function makePending(
  id: string,
  grossCents: number,
  customerName: string,
  paidAtIso: string,
): PendingReconciliationItem {
  const paidAt = new Date(paidAtIso);
  return {
    payment: {
      id,
      tenantId: TENANT_ID,
      appointmentId: '33333333-3333-4333-8333-333333333333',
      method: PaymentMethod.PIX,
      channel: PaymentChannel.MANUAL_DIRECT_PIX,
      status: PaymentStatus.PAID,
      reconciliationStatus: ReconciliationStatus.PENDING_REVIEW,
      installments: 1,
      grossCents,
      pspFeeCents: 0,
      feeSource: FeeSource.NONE,
      platformFeeCents: 0,
      netCents: grossCents,
      cashTenderedCents: null,
      cashChangeCents: null,
      posTerminalId: null,
      externalAccountId: ACCOUNT_ID,
      cashSessionId: null,
      recordedByUserId: null,
      reconciledByUserId: null,
      reconciledAt: null,
      reconciliationNotes: null,
      nsuAuthCode: null,
      receiptUrl: null,
      provider: null,
      providerPaymentId: null,
      idempotencyKey: `idem-${id}`,
      paidAt,
      createdAt: paidAt,
      updatedAt: paidAt,
    },
    appointmentStartsAt: paidAt,
    customerName,
    externalAccountLabel: 'Nubank do Almir',
  };
}

describe('Nubank Static Pix QR & Bank Statement Reconciliation', () => {
  it('generates valid Bacen EMV Pix BR Code with CRC16-CCITT and PNG QR data URL', async () => {
    const brCode = generateStaticPixBrCode({
      pixKey: 'almir@barbearia.com.br',
      beneficiaryName: 'Almir Barbeiro',
      beneficiaryCity: 'Maceió',
      amountCents: 5500,
      txid: 'MDV12345',
    });

    assert.ok(brCode.startsWith('000201'));
    assert.ok(brCode.includes('br.gov.bcb.pix'));
    assert.ok(brCode.includes('almir@barbearia.com.br'));
    assert.ok(brCode.includes('540555.00'));
    assert.ok(brCode.includes('5914ALMIR BARBEIRO'));
    assert.ok(brCode.includes('6006MACEIO'));
    const bodyWithoutCrc = brCode.slice(0, -4);
    assert.equal(brCode.slice(-4), crc16Ccitt(bodyWithoutCrc));
    assert.equal(maskPixKey('almir@barbearia.com.br', 'email'), 'al***@barbearia.com.br');

    const uow: UnitOfWork = {
      runInTransaction: async <T>(work: () => Promise<T>): Promise<T> => work(),
      runInTenantTransaction: async <T>(_t: string, work: () => Promise<T>): Promise<T> =>
        work(),
    };

    const useCase = new GenerateExternalAccountPixPayloadUseCase(
      uow,
      {
        findAll: async () => [],
        findById: async () => ({
          id: ACCOUNT_ID,
          tenantId: TENANT_ID,
          label: 'Nubank do Almir',
          bankName: 'Nubank',
          pixKeyType: 'email',
          pixKeyMasked: 'al***@barbearia.com.br',
          pixKeyEncrypted: 'enc:almir@barbearia.com.br',
          beneficiaryName: 'Almir Silva',
          beneficiaryCity: 'Maceió',
          active: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        create: async () => {
          throw new Error('unused');
        },
        update: async () => {
          throw new Error('unused');
        },
      },
      {
        encrypt: (plain) => `enc:${plain}`,
        decrypt: (cipher) => cipher.replace(/^enc:/, ''),
      },
    );

    const payload = await useCase.execute(
      TENANT_ID,
      ACCOUNT_ID,
      new GenerateStaticPixPayloadCommand({ amountCents: 5500, reference: 'apt-1' }),
    );
    assert.ok(payload.qrCodeDataUrl.startsWith('data:image/png;base64,'));
    assert.ok(payload.brCode.includes('540555.00'));
  });

  it('parses Nubank CSV and OFX statements and performs 1-to-1 greedy matching with confidence scoring', () => {
    const nubankCsv = [
      'Data,Valor,Identificador,Descrição',
      '25/12/2026,45.00,tx-01,"Transferência recebida pelo Pix - JOAO SILVA - CPF"',
      '25/12/2026,-20.00,tx-02,"Compra no débito"',
      '25/12/2026,50.00,tx-03,"Transferência recebida pelo Pix - DESCONHECIDO"',
    ].join('\n');

    const csvTxs = parseBankStatement(nubankCsv, 'auto');
    assert.equal(csvTxs.length, 2);
    assert.equal(csvTxs[0]?.amountCents, 4500);

    const pending = [
      makePending('p1', 4500, 'João Silva', '2026-12-25T15:00:00Z'),
      makePending('p2', 5000, 'Carlos Mendes', '2026-12-25T16:00:00Z'),
      makePending('p3', 5000, 'Pedro Lima', '2026-12-25T17:00:00Z'),
    ];

    const matches = matchBankStatementToPending(csvTxs, pending);
    assert.equal(matches.length, 2);
    assert.equal(matches[0]?.paymentId, 'p1');
    assert.equal(matches[0]?.confidence, 'high');
    assert.equal(matches[1]?.paymentId, 'p2');
    assert.equal(matches[1]?.confidence, 'medium');

    const ofxSample = `
      <OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
        <STMTTRN>
          <TRNTYPE>CREDIT
          <DTPOSTED>20261225150000[-03:BRT]
          <TRNAMT>45.00
          <FITID>OFX-999
          <MEMO>Pix recebido JOAO SILVA
        </STMTTRN>
      </BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>
    `;
    const ofxTxs = parseBankStatement(ofxSample, 'auto');
    assert.equal(ofxTxs.length, 1);
    assert.equal(ofxTxs[0]?.transactionId, 'OFX-999');
    assert.equal(ofxTxs[0]?.amountCents, 4500);
  });
});
