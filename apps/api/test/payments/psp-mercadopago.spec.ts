import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AppointmentFinancialStatus,
  AppointmentStatus,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
  ReconciliationStatus,
  UserRole,
} from '@mdv-barbearia-api/shared';
import { CreateCounterPixUseCase } from '../../src/modules/payments/application/use-cases';
import type { PaymentRecord } from '../../src/modules/payments/domain/entities';
import type { PaymentsRepository } from '../../src/modules/payments/domain/repositories';
import { SandboxPaymentProvider } from '../../src/modules/payments/infra/gateways/sandbox-payment.provider';
import { Permission } from '../../src/shared/domain/enums';
import type { AuthenticatedUser } from '../../src/shared/domain/interfaces';
import type { UnitOfWork } from '../../src/shared/domain/ports';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const APPOINTMENT_ID = '22222222-2222-4222-8222-222222222222';
const PRO_ID = '33333333-3333-4333-8333-333333333333';

const OWNER: AuthenticatedUser = {
  userId: '44444444-4444-4444-8444-444444444444',
  tenantId: TENANT_ID,
  role: UserRole.OWNER,
  professionalId: null,
  canRegisterPayments: true,
  permissions: Object.values(Permission),
};

describe('Mercado Pago & Sandbox PSP Charges', () => {
  it('generates counter-pix QR code in sandbox without applying prepay discount', async () => {
    const provider = new SandboxPaymentProvider();
    let createdPayment: PaymentRecord | null = null;

    const uow: UnitOfWork = {
      runInTransaction: async <T>(work: () => Promise<T>): Promise<T> => work(),
      runInTenantTransaction: async <T>(
        _t: string,
        work: () => Promise<T>,
      ): Promise<T> => work(),
    };

    const repo: PaymentsRepository = {
      findAppointmentContext: async () => ({
        id: APPOINTMENT_ID,
        tenantId: TENANT_ID,
        professionalId: PRO_ID,
        status: AppointmentStatus.IN_PROGRESS,
        financialStatus: AppointmentFinancialStatus.UNPAID,
        totalNetCents: 6500,
        paidTotalCents: 0,
        payments: [],
      }),
      findById: async () => null,
      findByIdempotencyKey: async () => null,
      findByProviderPaymentId: async () => null,
      listPendingReconciliation: async () => [],
      createPayment: async (input) => {
        createdPayment = {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          ...input,
          reconciledByUserId: null,
          reconciledAt: null,
          reconciliationNotes: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        return createdPayment;
      },
      updatePaymentReconciliation: async () => {
        throw new Error('unused');
      },
      updateReconciliationNotes: async () => {
        throw new Error('unused');
      },
      markPaymentRefunded: async () => {
        throw new Error('unused');
      },
      markPaymentPaidFromWebhook: async () => {
        throw new Error('unused');
      },
      updateAppointmentFinancialState: async () => undefined,
      recordWebhookEventIfNew: async () => true,
      markWebhookEventProcessed: async () => undefined,
    };

    const useCase = new CreateCounterPixUseCase(
      uow,
      repo,
      {
        findCurrentOpen: async () => null,
        findById: async () => null,
        listSessionPayments: async () => [],
        sumOnlinePrepaidAttended: async () => 0,
        createOpen: async () => {
          throw new Error('unused');
        },
        createMovement: async () => {
          throw new Error('unused');
        },
        closeSession: async () => {
          throw new Error('unused');
        },
      },
      provider,
      { record: async () => undefined },
    );

    const res = await useCase.execute(
      OWNER,
      APPOINTMENT_ID,
      '11111111-1111-4111-8111-999999999999',
    );

    assert.equal(res.amountCents, 6500);
    assert.equal(res.provider, 'mercadopago_sandbox');
    assert.equal(res.isSandbox, true);
    assert.ok(res.qrCode.includes('br.gov.bcb.pix'));
    assert.ok(typeof res.qrCodeBase64 === 'string' && res.qrCodeBase64.length > 50);
    assert.equal(
      (createdPayment as PaymentRecord | null)?.channel,
      PaymentChannel.BALCAO_PSP_PIX,
    );
    assert.equal(
      (createdPayment as PaymentRecord | null)?.method,
      PaymentMethod.PIX,
    );
    assert.equal(
      (createdPayment as PaymentRecord | null)?.status,
      PaymentStatus.PENDING,
    );
    assert.equal(
      (createdPayment as PaymentRecord | null)?.reconciliationStatus,
      ReconciliationStatus.PENDING_REVIEW,
    );
  });
});
