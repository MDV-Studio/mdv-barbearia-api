import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import {
  customerCancelPreviewDataSchema,
  type CustomerCancelPreviewData,
} from '../schemas/customer-cancel-preview-data.schema';

export class CustomerCancelPreviewResponse extends ApiSuccessResponse<CustomerCancelPreviewData> {
  constructor(data: CustomerCancelPreviewData) {
    super(
      data,
      'Política de cancelamento consultada com sucesso.',
      HttpStatus.OK,
      customerCancelPreviewDataSchema,
    );
  }
}
