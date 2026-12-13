import { UserRole } from '@mdv-barbearia-api/shared';
import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import {
  CurrentUser,
  Roles,
} from '../../../../../shared/presentation/http/decorators';
import {
  ListBotHandoffsUseCase,
  ResolveBotHandoffUseCase,
} from '../../../application/use-cases';
import {
  BotHandoffsListResponse,
  BotSessionResponse,
} from '../responses';

@Controller('admin/bot')
export class BotAdminController {
  constructor(
    private readonly listHandoffsUseCase: ListBotHandoffsUseCase,
    private readonly resolveHandoffUseCase: ResolveBotHandoffUseCase,
  ) {}

  @Roles(UserRole.OWNER, UserRole.RECEPTION)
  @Get('handoffs')
  async listHandoffs(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BotHandoffsListResponse> {
    const sessions = await this.listHandoffsUseCase.execute(user.tenantId);

    return new BotHandoffsListResponse({
      items: sessions.map((session) => ({
        id: session.id,
        tenantId: session.tenantId,
        phoneE164: session.phoneE164,
        customerId: session.customerId,
        state: session.state,
        handoffStatus: session.handoffStatus,
        handoffRequestedAt: session.handoffRequestedAt
          ? session.handoffRequestedAt.toISOString()
          : null,
        handoffResolvedByUserId: session.handoffResolvedByUserId,
        lastInteractionAt: session.lastInteractionAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
      })),
      total: sessions.length,
    });
  }

  @Roles(UserRole.OWNER, UserRole.RECEPTION)
  @Post('handoffs/:sessionId/resolve')
  @HttpCode(HttpStatus.OK)
  async resolveHandoff(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
  ): Promise<BotSessionResponse> {
    const resolved = await this.resolveHandoffUseCase.execute(
      user.tenantId,
      sessionId,
      user.userId,
    );

    return new BotSessionResponse({
      id: resolved.id,
      tenantId: resolved.tenantId,
      phoneE164: resolved.phoneE164,
      customerId: resolved.customerId,
      state: resolved.state,
      handoffStatus: resolved.handoffStatus,
      handoffRequestedAt: resolved.handoffRequestedAt
        ? resolved.handoffRequestedAt.toISOString()
        : null,
      handoffResolvedByUserId: resolved.handoffResolvedByUserId,
      lastInteractionAt: resolved.lastInteractionAt.toISOString(),
      expiresAt: resolved.expiresAt.toISOString(),
    });
  }
}
