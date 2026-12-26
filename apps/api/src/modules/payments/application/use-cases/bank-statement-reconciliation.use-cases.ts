import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import {
  PAYMENTS_REPOSITORY,
  type PaymentsRepository,
} from '../../domain/repositories';
import {
  matchBankStatementToPending,
  parseBankStatement,
  type StatementMatchCandidate,
} from '../../domain/services';
import {
  ApproveReconciliationCommand,
  type BatchApproveReconciliationCommand,
  type ImportBankStatementCommand,
} from '../commands';
import { ApproveReconciliationUseCase } from './payments.use-cases';

export interface BankStatementImportPreviewResult {
  readonly parsedTransactionsCount: number;
  readonly pendingPaymentsCount: number;
  readonly matched: readonly StatementMatchCandidate[];
  readonly unmatchedPendingCount: number;
}

export interface BatchApproveReconciliationResult {
  readonly approvedCount: number;
  readonly approvedPaymentIds: readonly string[];
}

@Injectable()
export class ImportBankStatementReconciliationUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
  ) {}

  execute(
    tenantId: string,
    command: ImportBankStatementCommand,
  ): Promise<BankStatementImportPreviewResult> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const transactions = parseBankStatement(
        command.props.content,
        command.props.format,
      );
      const pendingItems =
        await this.paymentsRepository.listPendingReconciliation(tenantId);
      const matched = matchBankStatementToPending(transactions, pendingItems);

      return {
        parsedTransactionsCount: transactions.length,
        pendingPaymentsCount: pendingItems.length,
        matched,
        unmatchedPendingCount: Math.max(0, pendingItems.length - matched.length),
      };
    });
  }
}

@Injectable()
export class BatchApproveReconciliationUseCase {
  constructor(
    private readonly approveReconciliationUseCase: ApproveReconciliationUseCase,
  ) {}

  async execute(
    tenantId: string,
    actorUserId: string,
    command: BatchApproveReconciliationCommand,
  ): Promise<BatchApproveReconciliationResult> {
    const approvedPaymentIds: string[] = [];
    const uniqueIds = [...new Set(command.props.paymentIds)];

    for (const paymentId of uniqueIds) {
      await this.approveReconciliationUseCase.execute(
        tenantId,
        paymentId,
        actorUserId,
        new ApproveReconciliationCommand({ notes: command.props.notes }),
      );
      approvedPaymentIds.push(paymentId);
    }

    return {
      approvedCount: approvedPaymentIds.length,
      approvedPaymentIds,
    };
  }
}
