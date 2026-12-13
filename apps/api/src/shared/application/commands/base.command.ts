import type { ZodError, ZodType, ZodTypeDef } from 'zod';
import { CommandValidationError } from '../../domain/errors';
import type { ValidationIssue } from '../../domain/interfaces';

export function mapZodErrorToValidationIssues(error: ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
    code: issue.code,
  }));
}

export abstract class BaseCommand<TProps> {
  readonly props: Readonly<TProps>;

  protected constructor(
    schema: ZodType<TProps, ZodTypeDef, unknown>,
    rawInput: unknown,
  ) {
    const result = schema.safeParse(rawInput);

    if (!result.success) {
      throw new CommandValidationError(mapZodErrorToValidationIssues(result.error));
    }

    this.props = Object.freeze(result.data);
  }
}
