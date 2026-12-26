import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UserRole } from '@mdv-barbearia-api/shared';
import { GetBillingSubscriptionUseCase } from '../../src/modules/billing/application/use-cases/get-billing-subscription.use-case';
import { BillingController } from '../../src/modules/billing/presentation/http/controllers/billing.controller';
import { ROLES_KEY } from '../../src/shared/presentation/http/decorators';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';

describe('Billing Subscription (SPEC-billing)', () => {
  it('computes remaining trial days and expiration using controlled clock', async () => {
    const useCase = new GetBillingSubscriptionUseCase({
      findTenantById: async () => ({
        id: TENANT_ID,
        name: 'Barbearia do Almir',
        status: 'trial',
        trialEndsAt: new Date('2026-12-30T00:00:00.000Z'),
      }),
    });

    const activeTrial = await useCase.execute(
      TENANT_ID,
      new Date('2026-12-25T12:00:00.000Z'),
    );
    assert.equal(activeTrial.status, 'trial');
    assert.equal(activeTrial.trialDaysRemaining, 5);
    assert.equal(activeTrial.isTrialExpired, false);

    const expiredTrial = await useCase.execute(
      TENANT_ID,
      new Date('2026-12-31T00:00:00.000Z'),
    );
    assert.equal(expiredTrial.trialDaysRemaining, 0);
    assert.equal(expiredTrial.isTrialExpired, true);
  });

  it('restricts subscription route to owner role', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, BillingController);
    assert.deepEqual(roles, [UserRole.OWNER]);
  });
});
