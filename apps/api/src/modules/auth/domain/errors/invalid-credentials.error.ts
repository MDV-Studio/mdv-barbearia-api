import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class InvalidCredentialsError extends DomainError {
  constructor(message = 'E-mail ou senha inválidos.') {
    super(DomainErrorCode.UNAUTHORIZED, message);
  }
}
