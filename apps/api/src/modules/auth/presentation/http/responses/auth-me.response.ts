import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import { authUserDataSchema, type AuthUserData } from '../schemas';

export class AuthMeResponse extends ApiSuccessResponse<AuthUserData> {
  constructor(data: AuthUserData, message = 'Usuário autenticado.') {
    super(data, message, HttpStatus.OK, authUserDataSchema);
  }
}
