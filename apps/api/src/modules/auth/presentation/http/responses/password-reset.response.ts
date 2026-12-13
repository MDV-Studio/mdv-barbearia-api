import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';

export class PasswordResetResponse extends ApiSuccessResponse<null> {
  constructor(message: string) {
    super(null, message);
  }
}
