import { HttpStatus } from '@nestjs/common';
import type { z } from 'zod';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import { publicQuoteDataSchema } from '../schemas/public-quote-data.schema';

export class PublicQuoteResponse extends ApiSuccessResponse<z.infer<typeof publicQuoteDataSchema>> {
  constructor(data: z.infer<typeof publicQuoteDataSchema>) {
    super(data, 'Cotação calculada com sucesso.', HttpStatus.OK, publicQuoteDataSchema);
  }
}
