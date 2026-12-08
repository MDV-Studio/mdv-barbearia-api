import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import { authSessionDataSchema, type AuthSessionData } from '../schemas';

export class AuthSessionResponse extends ApiSuccessResponse<AuthSessionData> {
  constructor(
    data: AuthSessionData,
    message = 'Autenticação realizada com sucesso.',
    status: number = HttpStatus.OK,
  ) {
    super(data, message, status, authSessionDataSchema);
  }
}
