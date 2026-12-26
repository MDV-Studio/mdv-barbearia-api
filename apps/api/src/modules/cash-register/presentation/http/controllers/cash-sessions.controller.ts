import { UserRole } from '@mdv-barbearia-api/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Permission } from '../../../../../shared/domain/enums';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../../../../shared/presentation/http/decorators';
import {
  CloseCashSessionCommand,
  OpenCashSessionCommand,
  RecordCashMovementCommand,
} from '../../../application/commands';
import {
  CloseCashSessionUseCase,
  GetCurrentCashSessionUseCase,
  OpenCashSessionUseCase,
  RecordCashMovementUseCase,
} from '../../../application/use-cases';
import type {
  CashMovement,
  CashSession,
  CashSessionSummarySnapshot,
} from '../../../domain/entities';
import {
  CashMovementCreatedResponse,
  CashSessionClosedResponse,
  CurrentCashSessionResponse,
} from '../responses/cash-register.responses';
import type {
  CashMovementData,
  CashSessionData,
  CashSessionSummaryData,
} from '../schemas/cash-register-data.schema';

@Roles(UserRole.OWNER, UserRole.RECEPTION)
@RequirePermissions(Permission.CASH_SESSION_OPERATE)
@Controller('admin/cash-sessions')
export class CashSessionsController {
  constructor(
    private readonly getCurrentCashSessionUseCase: GetCurrentCashSessionUseCase,
    private readonly openCashSessionUseCase: OpenCashSessionUseCase,
    private readonly recordCashMovementUseCase: RecordCashMovementUseCase,
    private readonly closeCashSessionUseCase: CloseCashSessionUseCase,
  ) {}

  @Get('current')
  async current(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CurrentCashSessionResponse> {
    const result = await this.getCurrentCashSessionUseCase.execute(
      user.tenantId,
    );

    return new CurrentCashSessionResponse({
      session: result ? this.serializeSession(result.session) : null,
      summary: result ? this.serializeSummary(result.summary) : null,
    });
  }

  @Post('open')
  @HttpCode(HttpStatus.CREATED)
  async open(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<CurrentCashSessionResponse> {
    const command = new OpenCashSessionCommand(body);
    const result = await this.openCashSessionUseCase.execute(
      user.tenantId,
      user.userId,
      command,
    );

    return new CurrentCashSessionResponse(
      {
        session: this.serializeSession(result.session),
        summary: this.serializeSummary(result.summary),
      },
      'Caixa aberto com sucesso.',
      HttpStatus.CREATED,
    );
  }

  @Post(':id/movements')
  @HttpCode(HttpStatus.CREATED)
  async recordMovement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ): Promise<CashMovementCreatedResponse> {
    const command = new RecordCashMovementCommand(body);
    const result = await this.recordCashMovementUseCase.execute(
      user.tenantId,
      id,
      user.userId,
      command,
    );

    return new CashMovementCreatedResponse({
      movement: this.serializeMovement(result.movement),
      summary: this.serializeSummary(result.summary),
    });
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  async close(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ): Promise<CashSessionClosedResponse> {
    const command = new CloseCashSessionCommand(body);
    const closed = await this.closeCashSessionUseCase.execute(
      user.tenantId,
      id,
      user.userId,
      command,
    );

    return new CashSessionClosedResponse(this.serializeSession(closed));
  }

  private serializeMovement(movement: CashMovement): CashMovementData {
    return {
      id: movement.id,
      cashSessionId: movement.cashSessionId,
      userId: movement.userId,
      type: movement.type,
      amountCents: movement.amountCents,
      reason: movement.reason,
      paymentId: movement.paymentId,
      createdAt: movement.createdAt.toISOString(),
    };
  }

  private serializeSummary(
    summary: CashSessionSummarySnapshot,
  ): CashSessionSummaryData {
    return {
      openingFloatCents: summary.openingFloatCents,
      cashPaymentsCents: summary.cashPaymentsCents,
      suppliesCents: summary.suppliesCents,
      withdrawalsCents: summary.withdrawalsCents,
      cashRefundsCents: summary.cashRefundsCents,
      expectedCashCents: summary.expectedCashCents,
      byChannel: summary.byChannel.map((item) => ({ ...item })),
      byTerminal: summary.byTerminal.map((item) => ({ ...item })),
      byExternalAccount: summary.byExternalAccount.map((item) => ({ ...item })),
      pendingReviewCount: summary.pendingReviewCount,
      pendingReviewCents: summary.pendingReviewCents,
      onlinePrepaidAttendedCents: summary.onlinePrepaidAttendedCents,
    };
  }

  private serializeSession(session: CashSession): CashSessionData {
    return {
      id: session.id,
      tenantId: session.tenantId,
      openedByUserId: session.openedByUserId,
      closedByUserId: session.closedByUserId,
      status: session.status,
      openedAt: session.openedAt.toISOString(),
      closedAt: session.closedAt ? session.closedAt.toISOString() : null,
      openingFloatCents: session.openingFloatCents,
      expectedCashCents: session.expectedCashCents,
      countedCashCents: session.countedCashCents,
      cashDifferenceCents: session.cashDifferenceCents,
      summarySnapshot: session.summarySnapshot
        ? this.serializeSummary(session.summarySnapshot)
        : null,
      notes: session.notes,
      movements: session.movements.map((m) => this.serializeMovement(m)),
    };
  }
}
