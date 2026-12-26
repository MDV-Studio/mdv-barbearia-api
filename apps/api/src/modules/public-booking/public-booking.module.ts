import { Module } from '@nestjs/common';
import { MessagingModule } from '../messaging/messaging.module';
import { PaymentsModule } from '../payments/payments.module';
import { SchedulingModule } from '../scheduling/scheduling.module';
import { CreatePublicBookingUseCase } from './application/use-cases/create-public-booking.use-case';
import { GetPublicAvailabilityDaysUseCase } from './application/use-cases/get-public-availability-days.use-case';
import { GetPublicAvailabilityUseCase } from './application/use-cases/get-public-availability.use-case';
import { GetPublicBookingStatusUseCase } from './application/use-cases/get-public-booking-status.use-case';
import { GetPublicQuoteUseCase } from './application/use-cases/get-public-quote.use-case';
import { GetStorefrontUseCase } from './application/use-cases/get-storefront.use-case';
import { ListPublicSlugsUseCase } from './application/use-cases/list-public-slugs.use-case';
import { ResolvePublicTenantUseCase } from './application/use-cases/resolve-public-tenant.use-case';
import { RequestCustomerOtpUseCase } from './application/use-cases/request-customer-otp.use-case';
import { VerifyCustomerOtpUseCase } from './application/use-cases/verify-customer-otp.use-case';
import { AuthorizeCustomerUseCase } from './application/use-cases/authorize-customer.use-case';
import { GetCustomerCancelPreviewUseCase } from './application/use-cases/get-customer-cancel-preview.use-case';
import { BOOKING_STATUS_CREDENTIAL } from './domain/gateways/booking-status-credential.gateway';
import { STOREFRONT_CACHE } from './domain/gateways/storefront-cache.gateway';
import { CUSTOMER_OTP_CRYPTO } from './domain/gateways/customer-otp-crypto.gateway';
import { CUSTOMER_OTP_RATE_LIMIT } from './domain/gateways/customer-otp-rate-limit.gateway';
import { CUSTOMER_OTP_REPOSITORY } from './domain/repositories/customer-otp.repository';
import { PUBLIC_BOOKING_REPOSITORY } from './domain/repositories/public-booking.repository';
import { RedisStorefrontCacheGateway } from './infra/cache/redis-storefront-cache.gateway';
import { RedisCustomerOtpRateLimitGateway } from './infra/cache/redis-customer-otp-rate-limit.gateway';
import { CustomerOtpPrismaRepository } from './infra/persistence/prisma/customer-otp.prisma.repository';
import { PublicBookingPrismaRepository } from './infra/persistence/prisma/public-booking.prisma.repository';
import { HmacBookingStatusCredentialGateway } from './infra/security/hmac-booking-status-credential.gateway';
import { CustomerOtpCryptoGateway } from './infra/security/customer-otp-crypto.gateway';
import { CustomerOtpController } from './presentation/http/controllers/customer-otp.controller';
import { CustomerBookingsController } from './presentation/http/controllers/customer-bookings.controller';
import { PublicBookingController } from './presentation/http/controllers/public-booking.controller';
import { PublicSlugsController } from './presentation/http/controllers/public-slugs.controller';

@Module({
  imports: [SchedulingModule, MessagingModule, PaymentsModule],
  controllers: [
    PublicSlugsController,
    PublicBookingController,
    CustomerOtpController,
    CustomerBookingsController,
  ],
  providers: [
    { provide: PUBLIC_BOOKING_REPOSITORY, useClass: PublicBookingPrismaRepository },
    { provide: BOOKING_STATUS_CREDENTIAL, useClass: HmacBookingStatusCredentialGateway },
    { provide: STOREFRONT_CACHE, useClass: RedisStorefrontCacheGateway },
    { provide: CUSTOMER_OTP_REPOSITORY, useClass: CustomerOtpPrismaRepository },
    { provide: CUSTOMER_OTP_RATE_LIMIT, useClass: RedisCustomerOtpRateLimitGateway },
    { provide: CUSTOMER_OTP_CRYPTO, useClass: CustomerOtpCryptoGateway },
    ResolvePublicTenantUseCase,
    GetStorefrontUseCase,
    ListPublicSlugsUseCase,
    GetPublicAvailabilityUseCase,
    GetPublicAvailabilityDaysUseCase,
    GetPublicQuoteUseCase,
    CreatePublicBookingUseCase,
    GetPublicBookingStatusUseCase,
    RequestCustomerOtpUseCase,
    VerifyCustomerOtpUseCase,
    AuthorizeCustomerUseCase,
    GetCustomerCancelPreviewUseCase,
  ],
})
export class PublicBookingModule {}
