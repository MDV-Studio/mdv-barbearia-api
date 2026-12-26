import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CashMovementType,
  CashSessionStatus,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
  ReconciliationStatus,
  UserRole,
} from '@mdv-barbearia-api/shared';
import {
  CloseCashSessionCommand,
  OpenCashSessionCommand,
  RecordCashMovementCommand,
} from '../../src/modules/cash-register/application/commands';
import {
  CloseCashSessionUseCase,
  OpenCashSessionUseCase,
  RecordCashMovementUseCase,
} from '../../src/modules/cash-register/application/use-cases';
import type {
  CashMovement,
  CashSession,
  CashSessionPaymentRecord,
} from '../../src/modules/cash-register/domain/entities';
import {
  CashSessionAlreadyClosedError,
  CashSessionAlreadyOpenError,
} from '../../src/modules/cash-register/domain/errors';
import type { CashSessionRepository } from '../../src/modules/cash-register/domain/repositories';
import { CashSessionsController } from '../../src/modules/cash-register/presentation/http/controllers/cash-sessions.controller';
import type { AuditLogEntry } from '../../src/shared/domain/interfaces';
import type { AuditLogger, UnitOfWork } from '../../src/shared/domain/ports';
import { ROLES_KEY } from '../../src/shared/presentation/http/decorators';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '99999999-9999-4999-8999-999999999999';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const TERMINAL_ID = '33333333-3333-4333-8333-333333333333';
const EXT_ACCOUNT_ID = '44444444-4444-4444-8444-444444444444';

function createFakeUnitOfWork(): UnitOfWork {
  return {
    runInTransaction: async <T>(work: () => Promise<T>): Promise<T> => work(),
    runInTenantTransaction: async <T>(
      _tenantId: string,
      work: () => Promise<T>,
    ): Promise<T> => work(),
  };
}

describe('Cash Register Module (SPEC-cash-register)', () => {
  it('blocks duplicate open session in same tenant with 409 while allowing another tenant to open independently', async () => {
    const sessions = new Map<string, CashSession>();
    let seq = 1;
    const repo: CashSessionRepository = {
      findCurrentOpen: async (tenantId) =>
        [...sessions.values()].find(
          (s) => s.tenantId === tenantId && s.status === CashSessionStatus.OPEN,
        ) ?? null,
      findById: async (tenantId, id) => {
        const s = sessions.get(id);
        return s && s.tenantId === tenantId ? s : null;
      },
      listSessionPayments: async () => [],
      sumOnlinePrepaidAttended: async () => 0,
      createOpen: async (input) => {
        const id = `77777777-7777-4777-8777-77777777777${seq++}`;
        const created: CashSession = {
          id,
          tenantId: input.tenantId,
          openedByUserId: input.openedByUserId,
          closedByUserId: null,
          status: CashSessionStatus.OPEN,
          openedAt: new Date(),
          closedAt: null,
          openingFloatCents: input.openingFloatCents,
          expectedCashCents: null,
          countedCashCents: null,
          cashDifferenceCents: null,
          summarySnapshot: null,
          notes: input.notes,
          movements: [],
        };
        sessions.set(id, created);
        return created;
      },
      createMovement: async () => {
        throw new Error('unused');
      },
      closeSession: async () => {
        throw new Error('unused');
      },
    };

    const auditLogger: AuditLogger = { record: async () => undefined };
    const openUseCase = new OpenCashSessionUseCase(
      createFakeUnitOfWork(),
      repo,
      auditLogger,
    );

    const firstA = await openUseCase.execute(
      TENANT_A,
      USER_ID,
      new OpenCashSessionCommand({ openingFloatCents: 10000 }),
    );
    assert.equal(firstA.session.openingFloatCents, 10000);

    await assert.rejects(
      () =>
        openUseCase.execute(
          TENANT_A,
          USER_ID,
          new OpenCashSessionCommand({ openingFloatCents: 5000 }),
        ),
      CashSessionAlreadyOpenError,
    );

    const firstB = await openUseCase.execute(
      TENANT_B,
      USER_ID,
      new OpenCashSessionCommand({ openingFloatCents: 20000 }),
    );
    assert.equal(firstB.session.tenantId, TENANT_B);
  });

  it('tracks supply/withdrawal movements, computes difference in cents on close, and freezes summary snapshot', async () => {
    const audits: AuditLogEntry[] = [];
    const auditLogger: AuditLogger = {
      record: async (entry) => {
        audits.push(entry);
      },
    };

    const sessions = new Map<string, CashSession>();
    let movSeq = 1;
    const sessionPayments: CashSessionPaymentRecord[] = [
      {
        id: 'p1',
        method: PaymentMethod.CASH,
        channel: PaymentChannel.CASH_REGISTER,
        status: PaymentStatus.PAID,
        reconciliationStatus: ReconciliationStatus.RECONCILED,
        grossCents: 6000,
        posTerminalId: null,
        posTerminalName: null,
        externalAccountId: null,
        externalAccountLabel: null,
      },
      {
        id: 'p2',
        method: PaymentMethod.CREDIT_CARD,
        channel: PaymentChannel.POS_MANUAL,
        status: PaymentStatus.PAID,
        reconciliationStatus: ReconciliationStatus.RECONCILED,
        grossCents: 12000,
        posTerminalId: TERMINAL_ID,
        posTerminalName: 'Stone Balcão',
        externalAccountId: null,
        externalAccountLabel: null,
      },
      {
        id: 'p3',
        method: PaymentMethod.PIX,
        channel: PaymentChannel.MANUAL_DIRECT_PIX,
        status: PaymentStatus.PAID,
        reconciliationStatus: ReconciliationStatus.PENDING_REVIEW,
        grossCents: 4500,
        posTerminalId: null,
        posTerminalName: null,
        externalAccountId: EXT_ACCOUNT_ID,
        externalAccountLabel: 'Nubank PJ',
      },
    ];

    const repo: CashSessionRepository = {
      findCurrentOpen: async (tenantId) =>
        [...sessions.values()].find(
          (s) => s.tenantId === tenantId && s.status === CashSessionStatus.OPEN,
        ) ?? null,
      findById: async (tenantId, id) => {
        const s = sessions.get(id);
        return s && s.tenantId === tenantId ? s : null;
      },
      listSessionPayments: async () => sessionPayments,
      sumOnlinePrepaidAttended: async () => 9000,
      createOpen: async (input) => {
        const created: CashSession = {
          id: '88888888-8888-4888-8888-888888888888',
          tenantId: input.tenantId,
          openedByUserId: input.openedByUserId,
          closedByUserId: null,
          status: CashSessionStatus.OPEN,
          openedAt: new Date('2026-12-25T11:00:00Z'),
          closedAt: null,
          openingFloatCents: input.openingFloatCents,
          expectedCashCents: null,
          countedCashCents: null,
          cashDifferenceCents: null,
          summarySnapshot: null,
          notes: input.notes,
          movements: [],
        };
        sessions.set(created.id, created);
        return created;
      },
      createMovement: async (input) => {
        const mov: CashMovement = {
          id: `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa${movSeq++}`,
          tenantId: input.tenantId,
          cashSessionId: input.cashSessionId,
          userId: input.userId,
          type: input.type,
          amountCents: input.amountCents,
          reason: input.reason,
          paymentId: null,
          createdAt: new Date(),
        };
        const current = sessions.get(input.cashSessionId)!;
        sessions.set(input.cashSessionId, {
          ...current,
          movements: [...current.movements, mov],
        });
        return mov;
      },
      closeSession: async (_t, id, input) => {
        const current = sessions.get(id)!;
        const closed: CashSession = {
          ...current,
          status: CashSessionStatus.CLOSED,
          closedByUserId: input.closedByUserId,
          closedAt: input.closedAt,
          expectedCashCents: input.expectedCashCents,
          countedCashCents: input.countedCashCents,
          cashDifferenceCents: input.cashDifferenceCents,
          summarySnapshot: input.summarySnapshot,
          notes: input.notes,
        };
        sessions.set(id, closed);
        return closed;
      },
    };

    const uow = createFakeUnitOfWork();
    const openUseCase = new OpenCashSessionUseCase(uow, repo, auditLogger);
    const movementUseCase = new RecordCashMovementUseCase(
      uow,
      repo,
      auditLogger,
    );
    const closeUseCase = new CloseCashSessionUseCase(uow, repo, auditLogger);

    const opened = await openUseCase.execute(
      TENANT_A,
      USER_ID,
      new OpenCashSessionCommand({ openingFloatCents: 10000 }),
    );

    const sup = await movementUseCase.execute(
      TENANT_A,
      opened.session.id,
      USER_ID,
      new RecordCashMovementCommand({
        type: CashMovementType.SUPPLY,
        amountCents: 5000,
        reason: 'Reforço de troco em notas menores',
      }),
    );
    assert.equal(sup.summary.expectedCashCents, 21000);

    const wd = await movementUseCase.execute(
      TENANT_A,
      opened.session.id,
      USER_ID,
      new RecordCashMovementCommand({
        type: CashMovementType.WITHDRAWAL,
        amountCents: 2500,
        reason: 'Compra de lâminas e água',
      }),
    );
    assert.equal(wd.summary.expectedCashCents, 18500);

    const closed = await closeUseCase.execute(
      TENANT_A,
      opened.session.id,
      USER_ID,
      new CloseCashSessionCommand({
        countedCashCents: 18000,
        notes: 'Faltou R$ 5,00 no troco',
      }),
    );

    assert.equal(closed.status, CashSessionStatus.CLOSED);
    assert.equal(closed.expectedCashCents, 18500);
    assert.equal(closed.countedCashCents, 18000);
    assert.equal(closed.cashDifferenceCents, -500);
    assert.equal(closed.summarySnapshot?.pendingReviewCount, 1);
    assert.equal(closed.summarySnapshot?.pendingReviewCents, 4500);
    assert.equal(closed.summarySnapshot?.onlinePrepaidAttendedCents, 9000);
    assert.equal(closed.summarySnapshot?.byTerminal[0]?.name, 'Stone Balcão');
    assert.equal(
      closed.summarySnapshot?.byExternalAccount[0]?.label,
      'Nubank PJ',
    );

    await assert.rejects(
      () =>
        movementUseCase.execute(
          TENANT_A,
          opened.session.id,
          USER_ID,
          new RecordCashMovementCommand({
            type: CashMovementType.SUPPLY,
            amountCents: 1000,
            reason: 'Tentativa pós-fechamento',
          }),
        ),
      CashSessionAlreadyClosedError,
    );

    assert.deepEqual(
      audits.map((a) => a.action),
      [
        'CASH_SESSION_OPENED',
        'CASH_MOVEMENT_RECORDED',
        'CASH_MOVEMENT_RECORDED',
        'CASH_SESSION_CLOSED',
      ],
    );
  });

  it('restricts cash session routes to owner and reception roles', () => {
    const controllerRoles = Reflect.getMetadata(
      ROLES_KEY,
      CashSessionsController,
    );
    assert.deepEqual(controllerRoles, [UserRole.OWNER, UserRole.RECEPTION]);
  });
});
