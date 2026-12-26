import { UserRole } from '@mdv-barbearia-api/shared';
import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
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
import { formatFinancialMetricsCsv } from '../../../domain/services/format-financial-csv';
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
  @Get('export.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async exportCsv(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: Record<string, unknown>,
    @Res() response: Response,
  ): Promise<void> {
    const command = new GetBarberDashboardCommand(query);
    const metrics = await this.getBarberDashboardUseCase.execute(user, command);
    const csv = formatFinancialMetricsCsv(metrics);

    response.setHeader(
      'Content-Disposition',
      `attachment; filename="relatorio-financeiro-${metrics.period}.csv"`,
    );
    response.status(HttpStatus.OK).send(csv);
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
