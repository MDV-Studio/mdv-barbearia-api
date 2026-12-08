import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class InvalidTokenError extends DomainError {
  constructor(message = 'Token inválido ou expirado.') {
    super(DomainErrorCode.UNAUTHORIZED, message);
  }
}
