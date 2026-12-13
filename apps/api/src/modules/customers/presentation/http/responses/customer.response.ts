import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import type { Customer } from '../../../domain/entities/customer.entity';
import { customerDataSchema } from '../schemas/customer-data.schema';

export class CustomerResponse extends ApiSuccessResponse<Customer> {
  constructor(data: Customer) {
    super(data, 'Cliente atualizado com sucesso.', HttpStatus.OK, customerDataSchema);
  }
}
