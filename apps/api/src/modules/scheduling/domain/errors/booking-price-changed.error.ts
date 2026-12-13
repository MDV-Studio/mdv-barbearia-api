import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class BookingPriceChangedError extends DomainError {
  constructor(readonly totalNetCents: number) {
    super(DomainErrorCode.CONFLICT, 'O preço da reserva mudou desde a cotação.');
  }
}
