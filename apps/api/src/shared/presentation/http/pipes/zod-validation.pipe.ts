import type { PipeTransform } from '@nestjs/common';
import type { ZodType, ZodTypeDef } from 'zod';
import { mapZodErrorToValidationIssues } from '../../../application/commands';
import { CommandValidationError } from '../../../domain/errors';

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
