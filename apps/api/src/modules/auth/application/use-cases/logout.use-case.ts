import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { TOKEN_PROVIDER, type TokenProvider } from '../../domain/gateways';
import {
  REFRESH_TOKEN_REPOSITORY,
  type RefreshTokenRepository,
} from '../../domain/repositories';
import type { LogoutCommand } from '../commands';

@Injectable()
export class LogoutUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(REFRESH_TOKEN_REPOSITORY)
    private readonly refreshTokenRepository: RefreshTokenRepository,
    @Inject(TOKEN_PROVIDER)
    private readonly tokenProvider: TokenProvider,
  ) {}

  async execute(command: LogoutCommand): Promise<void> {
    const { refreshToken } = command.props;
    const tenantId =
      this.tokenProvider.extractTenantIdFromRefreshToken(refreshToken);

    if (!tenantId) {
      return;
    }

    const tokenHash = this.tokenProvider.hashRefreshToken(refreshToken);

    await this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const stored = await this.refreshTokenRepository.findByTokenHash(tokenHash);
      if (stored && !stored.isRevoked()) {
        await this.refreshTokenRepository.revokeFamily(stored.familyId);
      }
    });
  }
}
