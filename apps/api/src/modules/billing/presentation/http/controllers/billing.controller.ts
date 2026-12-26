import { UserRole } from '@mdv-barbearia-api/shared';
import { Controller, Get, HttpStatus } from '@nestjs/common';
import { z } from 'zod';
import { Permission } from '../../../../../shared/domain/enums';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../../../../shared/presentation/http/decorators';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  GetBillingSubscriptionUseCase,
  type BillingSubscriptionView,
} from '../../../application/use-cases/get-billing-subscription.use-case';

const billingSubscriptionDataSchema = z.object({
  tenantId: z.string().uuid(),
  tenantName: z.string(),
  planName: z.string(),
  status: z.enum(['trial', 'active', 'suspended']),
  trialEndsAt: z.string().datetime().nullable(),
  trialDaysRemaining: z.number().int().min(0).nullable(),
  isTrialExpired: z.boolean(),
});

class BillingSubscriptionResponse extends ApiSuccessResponse<BillingSubscriptionView> {
  constructor(data: BillingSubscriptionView) {
    super(
      data,
      'Assinatura consultada com sucesso.',
      HttpStatus.OK,
      billingSubscriptionDataSchema,
    );
  }
}

@Roles(UserRole.OWNER)
@RequirePermissions(Permission.TENANT_MANAGE)
@Controller('admin/billing')
export class BillingController {
  constructor(
    private readonly getBillingSubscriptionUseCase: GetBillingSubscriptionUseCase,
  ) {}

  @Get('subscription')
  async getSubscription(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BillingSubscriptionResponse> {
    const view = await this.getBillingSubscriptionUseCase.execute(user.tenantId);
    return new BillingSubscriptionResponse(view);
  }
}
