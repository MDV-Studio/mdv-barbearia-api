import type { DomainErrorCode } from '../enums';
import type { ValidationIssue } from '../interfaces';

export abstract class DomainError extends Error {
  readonly code: DomainErrorCode | string;
  readonly details?: readonly ValidationIssue[];

  protected constructor(
    code: DomainErrorCode | string,
    message: string,
    details?: readonly ValidationIssue[],
  ) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.details = details;
  }
}
