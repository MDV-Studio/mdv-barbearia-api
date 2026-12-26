import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class PaymentAmountExceedsBalanceError extends DomainError {
  constructor(remainingCents: number) {
    super(
      DomainErrorCode.BUSINESS_RULE_VIOLATION,
      `Valor excede o saldo restante da comanda (${remainingCents} centavos).`,
    );
  }
}

export class PaymentCashTenderedInsufficientError extends DomainError {
  constructor() {
    super(
      DomainErrorCode.BUSINESS_RULE_VIOLATION,
      'Valor entregue em dinheiro deve ser maior ou igual ao valor cobrado.',
    );
  }
}

export class PaymentNotPendingReviewError extends DomainError {
  constructor() {
    super(
      DomainErrorCode.CONFLICT,
      'Este pagamento não está aguardando conferência.',
    );
  }
}

export class PaymentNotRefundableError extends DomainError {
  constructor() {
    super(
      DomainErrorCode.CONFLICT,
      'Apenas pagamentos quitados podem ser estornados.',
    );
  }
}

export class PaymentIdempotencyConflictError extends DomainError {
  constructor() {
    super(
      DomainErrorCode.IDEMPOTENCY_CONFLICT,
      'Chave de idempotência já utilizada para outro lançamento.',
    );
  }
}

export class InvalidPspWebhookSignatureError extends DomainError {
  constructor() {
    super(
      DomainErrorCode.UNAUTHORIZED,
      'Assinatura do webhook PSP inválida.',
    );
  }
}
