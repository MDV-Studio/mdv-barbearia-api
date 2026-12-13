import { UserRole } from '@mdv-barbearia-api/shared';
import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { Permission } from '../../../../../shared/domain/enums';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../../../../shared/presentation/http/decorators';
import { GetBarberDashboardCommand } from '../../../application/commands';
import {
  EnqueueMetricsRefreshUseCase,
  GetBarberDashboardUseCase,
} from '../../../application/use-cases';
import {
  BarberDashboardResponse,
  MetricsRefreshQueuedResponse,
} from '../responses';

@Controller('admin/reports')
export class ReportsController {
  constructor(
    private readonly getBarberDashboardUseCase: GetBarberDashboardUseCase,
    private readonly enqueueMetricsRefreshUseCase: EnqueueMetricsRefreshUseCase,
  ) {}

  @Roles(UserRole.OWNER, UserRole.PROFESSIONAL)
  @Get('dashboard')
  async getDashboard(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, unknown>,
  ): Promise<BarberDashboardResponse> {
    const command = new GetBarberDashboardCommand(query);
    const metrics = await this.getBarberDashboardUseCase.execute(user, command);

    return new BarberDashboardResponse(metrics);
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.REPORT_READ_ALL)
  @Post('refresh')
  @HttpCode(HttpStatus.ACCEPTED)
  async triggerRefresh(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MetricsRefreshQueuedResponse> {
    const { jobId } = await this.enqueueMetricsRefreshUseCase.execute(
      user.tenantId,
    );

    return new MetricsRefreshQueuedResponse({
      jobId,
      queued: true,
    });
  }
}
