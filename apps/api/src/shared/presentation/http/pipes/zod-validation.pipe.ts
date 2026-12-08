import type { PipeTransform } from '@nestjs/common';
import type { ZodType, ZodTypeDef } from 'zod';
import { mapZodErrorToValidationIssues } from '../../../application/commands';
import { CommandValidationError } from '../../../domain/errors';

/**
 * Pipe NestJS para validação de payloads HTTP (body, query, params) com schemas Zod.
 * Converte falhas do Zod em `CommandValidationError`, padronizado pelo `GlobalExceptionFilter`.
 */
export class ZodValidationPipe<TOutput> implements PipeTransform<unknown, TOutput> {
  constructor(private readonly schema: ZodType<TOutput, ZodTypeDef, unknown>) {}

  transform(value: unknown): TOutput {
    const result = this.schema.safeParse(value);

    if (!result.success) {
      throw new CommandValidationError(mapZodErrorToValidationIssues(result.error));
    }

    return result.data;
  }
}
