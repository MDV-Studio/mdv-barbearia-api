import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class AppointmentConflictError extends DomainError {
  constructor(message: string) {
    super(DomainErrorCode.CONFLICT, message);
  }
}
