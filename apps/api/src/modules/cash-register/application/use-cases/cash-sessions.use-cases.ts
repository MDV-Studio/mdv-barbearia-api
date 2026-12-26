import { CashSessionStatus } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import {
  AUDIT_LOGGER,
  UNIT_OF_WORK,
  type AuditLogger,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import type {
  CashMovement,
  CashSession,
  CashSessionSummarySnapshot,
} from '../../domain/entities';
import {
  CashSessionAlreadyClosedError,
  CashSessionAlreadyOpenError,
} from '../../domain/errors';
import {
  CASH_SESSION_REPOSITORY,
  type CashSessionRepository,
} from '../../domain/repositories';
import { computeCashSessionSummary } from '../../domain/services';
import type {
  CloseCashSessionCommand,
  OpenCashSessionCommand,
  RecordCashMovementCommand,
} from '../commands';

export interface CashSessionWithSummary {
  readonly session: CashSession;
  readonly summary: CashSessionSummarySnapshot;
}

@Injectable()
export class GetCurrentCashSessionUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(CASH_SESSION_REPOSITORY)
    private readonly cashSessionRepository: CashSessionRepository,
  ) {}

  execute(tenantId: string): Promise<CashSessionWithSummary | null> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const session = await this.cashSessionRepository.findCurrentOpen(tenantId);
      if (!session) {
        return null;
      }

      const [payments, onlinePrepaidAttendedCents] = await Promise.all([
        this.cashSessionRepository.listSessionPayments(tenantId, session.id),
        this.cashSessionRepository.sumOnlinePrepaidAttended(
          tenantId,
          session.openedAt,
          new Date(),
        ),
      ]);

      const summary = computeCashSessionSummary({
        openingFloatCents: session.openingFloatCents,
        movements: session.movements,
        payments,
        onlinePrepaidAttendedCents,
      });

      return { session, summary };
    });
  }
}

@Injectable()
export class OpenCashSessionUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(CASH_SESSION_REPOSITORY)
    private readonly cashSessionRepository: CashSessionRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    actorUserId: string,
    command: OpenCashSessionCommand,
  ): Promise<CashSessionWithSummary> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existing = await this.cashSessionRepository.findCurrentOpen(tenantId);
      if (existing) {
        throw new CashSessionAlreadyOpenError();
      }

      const created = await this.cashSessionRepository.createOpen({
        tenantId,
        openedByUserId: actorUserId,
        openingFloatCents: command.props.openingFloatCents,
        notes: command.props.notes,
      });

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'CASH_SESSION_OPENED',
        entity: 'cash_sessions',
        entityId: created.id,
        after: {
          openingFloatCents: created.openingFloatCents,
          notes: created.notes,
        },
      });

      const summary = computeCashSessionSummary({
        openingFloatCents: created.openingFloatCents,
        movements: created.movements,
        payments: [],
        onlinePrepaidAttendedCents: 0,
      });

      return { session: created, summary };
    });
  }
}

@Injectable()
export class RecordCashMovementUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(CASH_SESSION_REPOSITORY)
    private readonly cashSessionRepository: CashSessionRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    sessionId: string,
    actorUserId: string,
    command: RecordCashMovementCommand,
  ): Promise<{ movement: CashMovement; summary: CashSessionSummarySnapshot }> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const session = await this.cashSessionRepository.findById(
        tenantId,
        sessionId,
      );
      if (!session) {
        throw new ResourceNotFoundError('Sessão de caixa não encontrada.');
      }
      if (session.status !== CashSessionStatus.OPEN) {
        throw new CashSessionAlreadyClosedError();
      }

      const movement = await this.cashSessionRepository.createMovement({
        tenantId,
        cashSessionId: session.id,
        userId: actorUserId,
        type: command.props.type,
        amountCents: command.props.amountCents,
        reason: command.props.reason,
      });

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'CASH_MOVEMENT_RECORDED',
        entity: 'cash_movements',
        entityId: movement.id,
        after: {
          cashSessionId: session.id,
          type: movement.type,
          amountCents: movement.amountCents,
          reason: movement.reason,
        },
      });

      const [payments, onlinePrepaidAttendedCents] = await Promise.all([
        this.cashSessionRepository.listSessionPayments(tenantId, session.id),
        this.cashSessionRepository.sumOnlinePrepaidAttended(
          tenantId,
          session.openedAt,
          new Date(),
        ),
      ]);

      const summary = computeCashSessionSummary({
        openingFloatCents: session.openingFloatCents,
        movements: [...session.movements, movement],
        payments,
        onlinePrepaidAttendedCents,
      });

      return { movement, summary };
    });
  }
}

@Injectable()
export class CloseCashSessionUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(CASH_SESSION_REPOSITORY)
    private readonly cashSessionRepository: CashSessionRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    sessionId: string,
    actorUserId: string,
    command: CloseCashSessionCommand,
  ): Promise<CashSession> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const session = await this.cashSessionRepository.findById(
        tenantId,
        sessionId,
      );
      if (!session) {
        throw new ResourceNotFoundError('Sessão de caixa não encontrada.');
      }
      if (session.status !== CashSessionStatus.OPEN) {
        throw new CashSessionAlreadyClosedError();
      }

      const closedAt = new Date();
      const [payments, onlinePrepaidAttendedCents] = await Promise.all([
        this.cashSessionRepository.listSessionPayments(tenantId, session.id),
        this.cashSessionRepository.sumOnlinePrepaidAttended(
          tenantId,
          session.openedAt,
          closedAt,
        ),
      ]);

      const summarySnapshot = computeCashSessionSummary({
        openingFloatCents: session.openingFloatCents,
        movements: session.movements,
        payments,
        onlinePrepaidAttendedCents,
      });

      const expectedCashCents = summarySnapshot.expectedCashCents;
      const countedCashCents = command.props.countedCashCents;
      const cashDifferenceCents = countedCashCents - expectedCashCents;

      const closed = await this.cashSessionRepository.closeSession(
        tenantId,
        session.id,
        {
          closedByUserId: actorUserId,
          closedAt,
          expectedCashCents,
          countedCashCents,
          cashDifferenceCents,
          summarySnapshot,
          notes: command.props.notes ?? session.notes,
        },
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'CASH_SESSION_CLOSED',
        entity: 'cash_sessions',
        entityId: closed.id,
        before: { status: session.status },
        after: {
          status: closed.status,
          expectedCashCents,
          countedCashCents,
          cashDifferenceCents,
          pendingReviewCount: summarySnapshot.pendingReviewCount,
          pendingReviewCents: summarySnapshot.pendingReviewCents,
        },
      });

      return closed;
    });
  }
}
