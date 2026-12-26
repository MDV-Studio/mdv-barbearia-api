import { UserRole } from '@mdv-barbearia-api/shared';
import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { z } from 'zod';
import { LogLevel } from '../../domain/enums';
import type { AuthenticatedUser } from '../../domain/interfaces';
import { CurrentUser, Roles } from '../../presentation/http/decorators';
import { ApiSuccessResponse } from '../../presentation/http/responses';
import { DiscordLogService } from '../logging/discord-log.service';

const discordTestSchema = z.object({
  level: z.nativeEnum(LogLevel).optional().default(LogLevel.INFO),
  message: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .optional()
    .default('Teste de log enviado pela API mdv-barbearia-api.'),
});

@Controller('admin/observability')
export class ObservabilityAdminController {
  constructor(private readonly discordLogService: DiscordLogService) {}

  @Post('discord-test')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.OWNER)
  async sendTestLog(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ) {
    const parsed = discordTestSchema.parse(body ?? {});
    const result = await this.discordLogService.sendNow({
      level: parsed.level,
      category: 'infra',
      context: 'DiscordTestEndpoint',
      message: parsed.message,
      tenantId: user.tenantId,
      userId: user.userId,
      method: 'POST',
      path: '/api/v1/admin/observability/discord-test',
      statusCode: 200,
      metadata: {
        configured: this.discordLogService.isConfigured(),
        enabled: this.discordLogService.isEnabled(),
        minLevel: this.discordLogService.getConfiguredLevel(),
      },
    });

    return new ApiSuccessResponse(
      {
        configured: this.discordLogService.isConfigured(),
        enabled: this.discordLogService.isEnabled(),
        minLevel: this.discordLogService.getConfiguredLevel(),
        ...result,
      },
      result.sent
        ? 'Log de teste enviado ao Discord com sucesso.'
        : 'Não foi possível enviar o log de teste ao Discord.',
      HttpStatus.OK,
    );
  }
}
