import { DomainErrorCode } from '../enums';
import type { ValidationIssue } from '../interfaces';
import { DomainError } from './domain.error';

export class CommandValidationError extends DomainError {
  constructor(
    details: readonly ValidationIssue[],
    message = 'Dados de entrada inválidos.',
  ) {
    super(DomainErrorCode.VALIDATION_ERROR, message, details);
  }
}
