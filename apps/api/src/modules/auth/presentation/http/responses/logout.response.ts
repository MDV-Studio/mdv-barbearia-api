import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import { logoutDataSchema, type LogoutData } from '../schemas';

export class LogoutResponse extends ApiSuccessResponse<LogoutData> {
  constructor(message = 'Sessão encerrada com sucesso.') {
    super({ loggedOut: true }, message, HttpStatus.OK, logoutDataSchema);
  }
}
