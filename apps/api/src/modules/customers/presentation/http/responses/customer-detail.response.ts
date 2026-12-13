import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import type { Customer } from '../../../domain/entities/customer.entity';
import type { CustomerHistory } from '../../../domain/interfaces/customer-history.interface';
import { customerDetailDataSchema } from '../schemas/customer-detail-data.schema';

export class CustomerDetailResponse extends ApiSuccessResponse<Customer & CustomerHistory> {
  constructor(data: Customer & CustomerHistory) {
    super(data, 'Cliente consultado com sucesso.', HttpStatus.OK, customerDetailDataSchema);
  }
}
