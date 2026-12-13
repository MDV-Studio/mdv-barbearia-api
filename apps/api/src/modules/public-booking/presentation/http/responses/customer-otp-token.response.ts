import { HttpStatus } from '@nestjs/common';
import { z } from 'zod';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';

const schema = z.object({ accessToken: z.string().min(1), expiresInSeconds: z.number().int().positive() }).strict();

export class CustomerOtpTokenResponse extends ApiSuccessResponse<z.infer<typeof schema>> {
  constructor(data: z.infer<typeof schema>) {
    super(data, 'Código validado com sucesso.', HttpStatus.OK, schema);
  }
}
