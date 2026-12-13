import { DomainError } from '../../../../shared/domain/errors';

export class BookingIdempotencyConflictError extends DomainError {
  constructor() {
    super(DomainErrorCode.IDEMPOTENCY_CONFLICT, 'Esta chave de idempotência já foi usada para outra reserva.');
  }
}
import { DomainErrorCode } from '../../../../shared/domain/enums';
