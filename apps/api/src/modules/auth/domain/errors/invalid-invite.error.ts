import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class InvalidInviteError extends DomainError {
  constructor(message = 'Convite inválido, expirado ou já utilizado.') {
    super(DomainErrorCode.BUSINESS_RULE_VIOLATION, message);
  }
}
