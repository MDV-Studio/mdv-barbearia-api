import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';

export class CustomerOtpRequestedResponse extends ApiSuccessResponse<null> {
  constructor() {
    super(null, 'Se o telefone estiver cadastrado, você receberá um código pelo WhatsApp.');
  }
}
