import { DomainErrorCode } from '../enums';
import { DomainError } from './domain.error';

export class UnauthorizedError extends DomainError {
  constructor(message = 'Não autenticado.') {
    super(DomainErrorCode.UNAUTHORIZED, message);
  }
}
