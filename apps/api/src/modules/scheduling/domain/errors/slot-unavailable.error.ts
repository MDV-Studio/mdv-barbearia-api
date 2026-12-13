import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class SlotUnavailableError extends DomainError {
  constructor() {
    super(DomainErrorCode.SLOT_UNAVAILABLE, 'Este horário não está disponível.');
  }
}
