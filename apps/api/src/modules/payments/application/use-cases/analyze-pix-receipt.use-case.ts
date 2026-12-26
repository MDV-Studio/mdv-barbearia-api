import { Inject, Injectable } from '@nestjs/common';
import { LogLevel } from '../../../../shared/domain/enums';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { StructuredLoggerService } from '../../../../shared/infra/logging/structured-logger.service';
import {
  PIX_RECEIPT_EXTRACTOR,
  type ExtractedPixReceipt,
  type PixReceiptExtractor,
} from '../../domain/ports/pix-receipt-extractor.port';
import {
  PAYMENTS_REPOSITORY,
  type PaymentsRepository,
} from '../../domain/repositories';
import {
  formatReceiptReconciliationNote,
  matchPixReceiptToPending,
  type PixReceiptMatchResult,
} from '../../domain/services/match-pix-receipt';

export interface AnalyzePixReceiptInput {
  tenantId: string;
  imageBase64: string;
  mimeType: string;
  caption?: string | null;
  source?: 'whatsapp' | 'manual_upload';
}

export interface AnalyzePixReceiptOutput {
  extracted: ExtractedPixReceipt;
  matched: PixReceiptMatchResult | null;
  savedNoteToPaymentId: string | null;
  pendingPaymentsCount: number;
}

@Injectable()
export class AnalyzePixReceiptUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
    @Inject(PIX_RECEIPT_EXTRACTOR)
    private readonly extractor: PixReceiptExtractor,
    private readonly logger: StructuredLoggerService,
  ) {}

  async execute(input: AnalyzePixReceiptInput): Promise<AnalyzePixReceiptOutput> {
    const extracted = await this.extractor.extract({
      imageBase64: input.imageBase64,
      mimeType: input.mimeType,
      caption: input.caption,
    });

    const pendingItems = await this.unitOfWork.runInTenantTransaction(
      input.tenantId,
      () => this.paymentsRepository.listPendingReconciliation(input.tenantId),
    );

    const matched = matchPixReceiptToPending(extracted, pendingItems);
    let savedNoteToPaymentId: string | null = null;

    if (matched) {
      const note = formatReceiptReconciliationNote(
        extracted,
        input.source ?? 'whatsapp',
      );
      await this.unitOfWork.runInTenantTransaction(input.tenantId, () =>
        this.paymentsRepository.updateReconciliationNotes(
          input.tenantId,
          matched.paymentId,
          note,
        ),
      );
      savedNoteToPaymentId = matched.paymentId;

      this.logger.logBackend(
        LogLevel.INFO,
        `Comprovante Pix identificado automaticamente (${matched.confidence}): ${matched.customerName ?? 'Cliente'} · R$ ${(matched.amountCents / 100).toFixed(2)}`,
        AnalyzePixReceiptUseCase.name,
        {
          tenantId: input.tenantId,
          paymentId: matched.paymentId,
          provider: extracted.provider,
          bankName: extracted.bankName,
        },
      );
    }

    return {
      extracted,
      matched,
      savedNoteToPaymentId,
      pendingPaymentsCount: pendingItems.length,
    };
  }
}
