import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class TokenReuseDetectedError extends DomainError {
  constructor(message = 'Sessão invalidada por segurança. Faça login novamente.') {
    super(DomainErrorCode.UNAUTHORIZED, message);
  }
}
