import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AuthModule } from './modules/auth/auth.module';
import { BillingModule } from './modules/billing/billing.module';
import { BotModule } from './modules/bot/bot.module';
import { CashRegisterModule } from './modules/cash-register/cash-register.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { CouponsModule } from './modules/coupons/coupons.module';
import { CustomersModule } from './modules/customers/customers.module';
import { HealthModule } from './modules/health/health.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { PosModule } from './modules/pos/pos.module';
import { PublicBookingModule } from './modules/public-booking/public-booking.module';
import { ReportsModule } from './modules/reports/reports.module';
import { SchedulingModule } from './modules/scheduling/scheduling.module';
import { StaffModule } from './modules/staff/staff.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { CryptoModule } from './shared/infra/crypto/crypto.module';
import { ObservabilityModule } from './shared/infra/observability/observability.module';
import { PrismaModule } from './shared/infra/prisma/prisma.module';
import { RedisModule } from './shared/infra/redis/redis.module';
import { GlobalExceptionFilter } from './shared/presentation/http/filters';
import {
  JwtRs256AuthGuard,
  RbacGuard,
} from './shared/presentation/http/guards';
import { HttpLoggingInterceptor } from './shared/presentation/http/interceptors';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    EventEmitterModule.forRoot(),
    ObservabilityModule,
    CryptoModule,
    PrismaModule,
    RedisModule,
    AuthModule,
    TenantsModule,
    CatalogModule,
    CouponsModule,
    CustomersModule,
    StaffModule,
    SchedulingModule,
    PublicBookingModule,
    ReportsModule,
    MessagingModule,
    BotModule,
    PosModule,
    CashRegisterModule,
    PaymentsModule,
    BillingModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: HttpLoggingInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: JwtRs256AuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RbacGuard,
    },
  ],
})
export class AppModule {}
