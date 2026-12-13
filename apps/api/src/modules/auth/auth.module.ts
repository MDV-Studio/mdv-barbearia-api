import { Module } from '@nestjs/common';
import { TOKEN_VERIFIER } from '../../shared/domain/ports';
import { ConfirmPasswordResetUseCase } from './application/use-cases/confirm-password-reset.use-case';
import { DeliverPasswordResetUseCase } from './application/use-cases/deliver-password-reset.use-case';
import { RequestPasswordResetUseCase } from './application/use-cases/request-password-reset.use-case';
import {
  AcceptUserInviteUseCase,
  CreateUserInviteUseCase,
  LoginUseCase,
  LogoutUseCase,
  RefreshSessionUseCase,
  RegisterTenantUseCase,
} from './application/use-cases';
import { PASSWORD_HASHER, TOKEN_PROVIDER } from './domain/gateways';
import { PASSWORD_RESET_MAILER } from './domain/gateways/password-reset-mailer.gateway';
import { PASSWORD_RESET_QUEUE } from './domain/gateways/password-reset-queue.gateway';
import { PASSWORD_RESET_RATE_LIMIT } from './domain/gateways/password-reset-rate-limit.gateway';
import { PASSWORD_RESET_REPOSITORY } from './domain/repositories/password-reset.repository';
import {
  AUTH_USER_REPOSITORY,
  REFRESH_TOKEN_REPOSITORY,
  USER_INVITE_REPOSITORY,
} from './domain/repositories';
import { Argon2PasswordHasherGateway } from './infra/gateways/argon2-password-hasher.gateway';
import { RedisPasswordResetRateLimitGateway } from './infra/cache/redis-password-reset-rate-limit.gateway';
import { SmtpPasswordResetMailerGateway } from './infra/gateways/smtp-password-reset-mailer.gateway';
import { JwtRs256TokenGateway } from './infra/gateways/jwt-rs256-token.gateway';
import { AuthUserPrismaRepository } from './infra/persistence/prisma/auth-user.prisma.repository';
import { PasswordResetPrismaRepository } from './infra/persistence/prisma/password-reset.prisma.repository';
import { RefreshTokenPrismaRepository } from './infra/persistence/prisma/refresh-token.prisma.repository';
import { UserInvitePrismaRepository } from './infra/persistence/prisma/user-invite.prisma.repository';
import { AuthController } from './presentation/http/controllers/auth.controller';
import { PasswordResetController } from './presentation/http/controllers/password-reset.controller';
import { BullMqPasswordResetQueueGateway } from './infra/queues/bullmq-password-reset-queue.gateway';

@Module({
  controllers: [AuthController, PasswordResetController],
  providers: [
    JwtRs256TokenGateway,
    { provide: PASSWORD_RESET_REPOSITORY, useClass: PasswordResetPrismaRepository },
    { provide: PASSWORD_RESET_RATE_LIMIT, useClass: RedisPasswordResetRateLimitGateway },
    { provide: PASSWORD_RESET_MAILER, useClass: SmtpPasswordResetMailerGateway },
    { provide: PASSWORD_RESET_QUEUE, useClass: BullMqPasswordResetQueueGateway },
    RequestPasswordResetUseCase,
    ConfirmPasswordResetUseCase,
    DeliverPasswordResetUseCase,
    {
      provide: TOKEN_PROVIDER,
      useExisting: JwtRs256TokenGateway,
    },
    {
      provide: TOKEN_VERIFIER,
      useExisting: JwtRs256TokenGateway,
    },
    {
      provide: PASSWORD_HASHER,
      useClass: Argon2PasswordHasherGateway,
    },
    {
      provide: AUTH_USER_REPOSITORY,
      useClass: AuthUserPrismaRepository,
    },
    {
      provide: REFRESH_TOKEN_REPOSITORY,
      useClass: RefreshTokenPrismaRepository,
    },
    {
      provide: USER_INVITE_REPOSITORY,
      useClass: UserInvitePrismaRepository,
    },
    RegisterTenantUseCase,
    LoginUseCase,
    RefreshSessionUseCase,
    LogoutUseCase,
    CreateUserInviteUseCase,
    AcceptUserInviteUseCase,
  ],
  exports: [TOKEN_VERIFIER],
})
export class AuthModule {}
