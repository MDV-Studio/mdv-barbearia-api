import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AppointmentFinancialStatus, AppointmentStatus } from '@mdv-barbearia-api/shared';
import { GetCustomerCancelPreviewUseCase } from '../../src/modules/public-booking/application/use-cases/get-customer-cancel-preview.use-case';
import type { PublicBookingRepository } from '../../src/modules/public-booking/domain/repositories/public-booking.repository';
import type { ResolvePublicTenantUseCase } from '../../src/modules/public-booking/application/use-cases/resolve-public-tenant.use-case';
import type { ListCustomerAppointmentsUseCase } from '../../src/modules/scheduling/application/use-cases/list-customer-appointments.use-case';
import { ResourceNotFoundError } from '../../src/shared/domain/errors';
import type { UnitOfWork } from '../../src/shared/domain/ports';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const CUST_ID = '22222222-2222-4222-8222-222222222222';
const APPT_ID = '33333333-3333-4333-8333-333333333333';

const stubUow: UnitOfWork = {
  runInTransaction: async (fn) => fn(),
  runInTenantTransaction: async (_tenantId, fn) => fn(),
};

describe('GetCustomerCancelPreviewUseCase', () => {
  it('returns allowed true for unpaid future confirmed booking', async () => {
    const futureIso = new Date(Date.now() + 24 * 3_600_000).toISOString();
    const useCase = new GetCustomerCancelPreviewUseCase(
      stubUow,
      {
        storefront: async () => ({
          settings: { cancelDeadlineHours: 4 },
        }),
      } as unknown as PublicBookingRepository,
      {
        execute: async () => ({ id: TENANT_ID, name: 'MDV', slug: 'almir-barber', timezone: 'America/Maceio' }),
      } as unknown as ResolvePublicTenantUseCase,
      {
        execute: async () => [
          {
            id: APPT_ID,
            status: AppointmentStatus.CONFIRMED,
            financialStatus: AppointmentFinancialStatus.UNPAID,
            startsAt: futureIso,
            paidTotalCents: 0,
          },
        ],
      } as unknown as ListCustomerAppointmentsUseCase,
    );

    const preview = await useCase.execute('almir-barber', TENANT_ID, CUST_ID, APPT_ID);
    assert.equal(preview.allowed, true);
    assert.equal(preview.refundCents, 0);
    assert.equal(preview.cancelDeadlineHours, 4);
  });

  it('rejects missing booking with ResourceNotFoundError', async () => {
    const useCase = new GetCustomerCancelPreviewUseCase(
      stubUow,
      {
        storefront: async () => ({ settings: { cancelDeadlineHours: 4 } }),
      } as unknown as PublicBookingRepository,
      {
        execute: async () => ({ id: TENANT_ID, name: 'MDV', slug: 'almir-barber', timezone: 'America/Maceio' }),
      } as unknown as ResolvePublicTenantUseCase,
      { execute: async () => [] } as unknown as ListCustomerAppointmentsUseCase,
    );

    await assert.rejects(
      () => useCase.execute('almir-barber', TENANT_ID, CUST_ID, APPT_ID),
      ResourceNotFoundError,
    );
  });
});
