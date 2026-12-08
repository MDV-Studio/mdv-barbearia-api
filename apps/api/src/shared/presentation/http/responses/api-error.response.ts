import { apiErrorDetailSchema, type ApiErrorDetail } from '../schemas';
import { BaseApiResponse } from './base-api.response';

/**
 * Resposta genérica de erro: `{ status, data: null, error }`.
 */
export class ApiErrorResponse extends BaseApiResponse<null> {
  declare readonly data: null;
  readonly error: ApiErrorDetail;

  constructor(status: number, error: ApiErrorDetail) {
    const validatedError = apiErrorDetailSchema.parse(error);
    super(status, null);
    this.error = validatedError;
  }
}
