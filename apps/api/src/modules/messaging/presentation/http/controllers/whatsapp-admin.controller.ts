import { UserRole } from '@mdv-barbearia-api/shared';
import { Body, Controller, Get, Put } from '@nestjs/common';
import { Permission } from '../../../../../shared/domain/enums';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../../../../shared/presentation/http/decorators';
import { ConfigureWhatsappAccountCommand } from '../../../application/commands';
import {
  ConfigureWhatsappAccountUseCase,
  GetWhatsappStatusUseCase,
} from '../../../application/use-cases';
import {
  WhatsappAccountResponse,
  WhatsappStatusResponse,
} from '../responses';

@Controller('admin/whatsapp')
export class WhatsappAdminController {
  constructor(
    private readonly configureAccountUseCase: ConfigureWhatsappAccountUseCase,
    private readonly getStatusUseCase: GetWhatsappStatusUseCase,
  ) {}

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.TENANT_MANAGE)
  @Put('account')
  async configureAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<WhatsappAccountResponse> {
    const command = new ConfigureWhatsappAccountCommand(body);
    const saved = await this.configureAccountUseCase.execute(
      user.tenantId,
      user.userId,
      command,
    );

    return new WhatsappAccountResponse({
      id: saved.id,
      tenantId: saved.tenantId,
      wabaId: saved.wabaId,
      phoneNumberId: saved.phoneNumberId,
      displayPhoneNumber: saved.displayPhoneNumber,
      status: saved.status,
      botEnabled: saved.botEnabled,
      lastHealthCheckAt: saved.lastHealthCheckAt
        ? saved.lastHealthCheckAt.toISOString()
        : null,
      updatedAt: saved.updatedAt.toISOString(),
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.TENANT_MANAGE)
  @Get('status')
  async getStatus(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<WhatsappStatusResponse> {
    const status = await this.getStatusUseCase.execute(user.tenantId);
    return new WhatsappStatusResponse(status);
  }
}
