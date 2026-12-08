import { Module } from '@nestjs/common';
import { TOKEN_VERIFIER } from '../../shared/domain/ports';
import {
  LoginUseCase,
  LogoutUseCase,
  RefreshSessionUseCase,
  RegisterTenantUseCase,
} from './application/use-cases';
import { PASSWORD_HASHER, TOKEN_PROVIDER } from './domain/gateways';
import {
  AUTH_USER_REPOSITORY,
  REFRESH_TOKEN_REPOSITORY,
} from './domain/repositories';
import { Argon2PasswordHasherGateway } from './infra/gateways/argon2-password-hasher.gateway';
import { JwtRs256TokenGateway } from './infra/gateways/jwt-rs256-token.gateway';
import { AuthUserPrismaRepository } from './infra/persistence/prisma/auth-user.prisma.repository';
import { RefreshTokenPrismaRepository } from './infra/persistence/prisma/refresh-token.prisma.repository';
import { AuthController } from './presentation/http/controllers/auth.controller';

@Module({
  controllers: [AuthController],
  providers: [
    JwtRs256TokenGateway,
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
    RegisterTenantUseCase,
    LoginUseCase,
    RefreshSessionUseCase,
    LogoutUseCase,
  ],
  exports: [TOKEN_VERIFIER],
})
export class AuthModule {}
