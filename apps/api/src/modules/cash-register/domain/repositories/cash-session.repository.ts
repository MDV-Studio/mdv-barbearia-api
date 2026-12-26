import type { CashMovementType } from '@mdv-barbearia-api/shared';
import type {
  CashMovement,
  CashSession,
  CashSessionPaymentRecord,
  CashSessionSummarySnapshot,
} from '../entities';

export const CASH_SESSION_REPOSITORY = Symbol('CASH_SESSION_REPOSITORY');

export interface OpenCashSessionRecordInput {
  readonly tenantId: string;
  readonly openedByUserId: string;
  readonly openingFloatCents: number;
  readonly notes: string | null;
}

export interface CreateCashMovementRecordInput {
  readonly tenantId: string;
  readonly cashSessionId: string;
  readonly userId: string;
  readonly type: CashMovementType;
  readonly amountCents: number;
  readonly reason: string;
  readonly paymentId?: string | null;
}

export interface CloseCashSessionRecordInput {
  readonly closedByUserId: string;
  readonly closedAt: Date;
  readonly expectedCashCents: number;
  readonly countedCashCents: number;
  readonly cashDifferenceCents: number;
  readonly summarySnapshot: CashSessionSummarySnapshot;
  readonly notes: string | null;
}

export interface CashSessionRepository {
  findCurrentOpen(tenantId: string): Promise<CashSession | null>;
  findById(tenantId: string, sessionId: string): Promise<CashSession | null>;
  listSessionPayments(
    tenantId: string,
    cashSessionId: string,
  ): Promise<CashSessionPaymentRecord[]>;
  sumOnlinePrepaidAttended(
    tenantId: string,
    from: Date,
    to: Date,
  ): Promise<number>;
  createOpen(input: OpenCashSessionRecordInput): Promise<CashSession>;
  createMovement(input: CreateCashMovementRecordInput): Promise<CashMovement>;
  closeSession(
    tenantId: string,
    sessionId: string,
    input: CloseCashSessionRecordInput,
  ): Promise<CashSession>;
}
