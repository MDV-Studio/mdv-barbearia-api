import { UserRole } from '@mdv-barbearia-api/shared';
import { Body, Controller, Get, Put } from '@nestjs/common';
import { Permission } from '../../../../../shared/domain/enums';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../../../../shared/presentation/http/decorators';
import {
  UpdateTenantProfileCommand,
  UpdateTenantSettingsCommand,
} from '../../../application/commands';
import {
  GetTenantOverviewUseCase,
  UpdateTenantProfileUseCase,
  UpdateTenantSettingsUseCase,
} from '../../../application/use-cases';
import {
  TenantOverviewResponse,
  TenantProfileResponse,
  TenantSettingsResponse,
} from '../responses';

@Controller('admin')
export class TenantsController {
  constructor(
    private readonly getTenantOverviewUseCase: GetTenantOverviewUseCase,
    private readonly updateTenantProfileUseCase: UpdateTenantProfileUseCase,
    private readonly updateTenantSettingsUseCase: UpdateTenantSettingsUseCase,
  ) {}

  @Get('tenant')
  async getOverview(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TenantOverviewResponse> {
    const overview = await this.getTenantOverviewUseCase.execute(user.tenantId);

    return new TenantOverviewResponse({
      id: overview.id,
      name: overview.name,
      slug: overview.slug,
      status: overview.status,
      timezone: overview.timezone,
      trialEndsAt: overview.trialEndsAt
        ? overview.trialEndsAt.toISOString()
        : null,
      profile: overview.profile
        ? {
            ...overview.profile,
            updatedAt: overview.profile.updatedAt.toISOString(),
          }
        : null,
      settings: overview.settings
        ? {
            ...overview.settings,
            updatedAt: overview.settings.updatedAt.toISOString(),
          }
        : null,
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.TENANT_MANAGE)
  @Put('profile')
  async updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<TenantProfileResponse> {
    const command = new UpdateTenantProfileCommand(body);
    const profile = await this.updateTenantProfileUseCase.execute(
      user.tenantId,
      command,
    );

    return new TenantProfileResponse({
      ...profile,
      updatedAt: profile.updatedAt.toISOString(),
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.TENANT_MANAGE)
  @Put('settings')
  async updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<TenantSettingsResponse> {
    const command = new UpdateTenantSettingsCommand(body);
    const settings = await this.updateTenantSettingsUseCase.execute(
      user.tenantId,
      user.userId,
      command,
    );

    return new TenantSettingsResponse({
      ...settings,
      updatedAt: settings.updatedAt.toISOString(),
    });
  }
}
