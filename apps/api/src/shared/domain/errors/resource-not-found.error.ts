import { DomainErrorCode } from '../enums';
import { DomainError } from './domain.error';

export class ResourceNotFoundError extends DomainError {
  constructor(message = 'Recurso não encontrado.') {
    super(DomainErrorCode.RESOURCE_NOT_FOUND, message);
  }
}
