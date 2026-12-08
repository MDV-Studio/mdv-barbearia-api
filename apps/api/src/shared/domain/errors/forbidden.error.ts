import { DomainErrorCode } from '../enums';
import { DomainError } from './domain.error';

export class ForbiddenError extends DomainError {
  constructor(message = 'Você não tem permissão para executar esta ação.') {
    super(DomainErrorCode.FORBIDDEN, message);
  }
}
