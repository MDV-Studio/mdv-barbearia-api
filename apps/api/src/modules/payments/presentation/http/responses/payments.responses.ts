import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  bankStatementPreviewDataSchema,
  batchApproveReconciliationDataSchema,
  counterPixCreatedDataSchema,
  paymentLinkCreatedDataSchema,
  paymentMutationDataSchema,
  pendingReconciliationListDataSchema,
  pspWebhookAckDataSchema,
  type BankStatementPreviewData,
  type BatchApproveReconciliationData,
  type CounterPixCreatedData,
  type PaymentLinkCreatedData,
  type PaymentMutationData,
  type PendingReconciliationListData,
  type PspWebhookAckData,
} from '../schemas/payments-data.schema';

export class PaymentMutationResponse extends ApiSuccessResponse<PaymentMutationData> {
  constructor(
    data: PaymentMutationData,
    message = 'Pagamento processado com sucesso.',
    status: number = HttpStatus.OK,
  ) {
    super(data, message, status, paymentMutationDataSchema);
  }
}

export class PendingReconciliationListResponse extends ApiSuccessResponse<PendingReconciliationListData> {
  constructor(
    data: PendingReconciliationListData,
    message = 'Fila de conferência carregada com sucesso.',
  ) {
    super(
      data,
      message,
      HttpStatus.OK,
      pendingReconciliationListDataSchema,
    );
  }
}

export class PspWebhookAckResponse extends ApiSuccessResponse<PspWebhookAckData> {
  constructor(data: PspWebhookAckData) {
    super(data, 'Webhook recebido.', HttpStatus.OK, pspWebhookAckDataSchema);
  }
}

export class CounterPixCreatedResponse extends ApiSuccessResponse<CounterPixCreatedData> {
  constructor(data: CounterPixCreatedData) {
    super(
      data,
      'QR Pix de balcão gerado com sucesso.',
      HttpStatus.CREATED,
      counterPixCreatedDataSchema,
    );
  }
}

export class PaymentLinkCreatedResponse extends ApiSuccessResponse<PaymentLinkCreatedData> {
  constructor(data: PaymentLinkCreatedData) {
    super(
      data,
      'Link de pagamento gerado com sucesso.',
      HttpStatus.CREATED,
      paymentLinkCreatedDataSchema,
    );
  }
}

export class BankStatementPreviewResponse extends ApiSuccessResponse<BankStatementPreviewData> {
  constructor(data: BankStatementPreviewData) {
    super(
      data,
      'Extrato bancário analisado com sucesso.',
      HttpStatus.OK,
      bankStatementPreviewDataSchema,
    );
  }
}

export class BatchApproveReconciliationResponse extends ApiSuccessResponse<BatchApproveReconciliationData> {
  constructor(data: BatchApproveReconciliationData) {
    super(
      data,
      'Pagamentos conciliados em lote com sucesso.',
      HttpStatus.OK,
      batchApproveReconciliationDataSchema,
    );
  }
}
