import { HttpStatus } from '@nestjs/common';
import type { ZodType, ZodTypeDef } from 'zod';
import { BaseApiResponse } from './base-api.response';

/**
 * Resposta genérica de sucesso: `{ status, data, message }`.
 * Respostas específicas de cada módulo devem herdar desta classe e passar seu schema Zod.
 */
export class ApiSuccessResponse<TData> extends BaseApiResponse<TData> {
  declare readonly data: TData;
  readonly message: string;

  constructor(
    data: TData,
    message = 'Operação realizada com sucesso.',
    status: number = HttpStatus.OK,
    dataSchema?: ZodType<TData, ZodTypeDef, unknown>,
  ) {
    const validatedData = dataSchema ? dataSchema.parse(data) : data;
    super(status, validatedData);
    this.message = message;
  }

  static ok<TData>(
    data: TData,
    message = 'Operação realizada com sucesso.',
    dataSchema?: ZodType<TData, ZodTypeDef, unknown>,
  ): ApiSuccessResponse<TData> {
    return new ApiSuccessResponse(data, message, HttpStatus.OK, dataSchema);
  }

  static created<TData>(
    data: TData,
    message = 'Recurso criado com sucesso.',
    dataSchema?: ZodType<TData, ZodTypeDef, unknown>,
  ): ApiSuccessResponse<TData> {
    return new ApiSuccessResponse(data, message, HttpStatus.CREATED, dataSchema);
  }
}
