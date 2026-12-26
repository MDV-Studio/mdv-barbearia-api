import { Module } from '@nestjs/common';
import {
  BILLING_TENANT_READER,
  BillingTenantPrismaReader,
  GetBillingSubscriptionUseCase,
} from './application/use-cases/get-billing-subscription.use-case';
import { BillingController } from './presentation/http/controllers/billing.controller';

@Module({
  controllers: [BillingController],
  providers: [
    {
      provide: BILLING_TENANT_READER,
      useClass: BillingTenantPrismaReader,
    },
    GetBillingSubscriptionUseCase,
  ],
  exports: [GetBillingSubscriptionUseCase],
})
export class BillingModule {}
