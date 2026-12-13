import { HttpStatus } from '@nestjs/common';
import { z } from 'zod';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses/api-success.response';
import type { Customer } from '../../../domain/entities/customer.entity';
import { customerDataSchema } from '../schemas/customer-data.schema';

export class CustomersListResponse extends ApiSuccessResponse<Customer[]> {
  constructor(data: Customer[]) {
    super(data, 'Clientes consultados com sucesso.', HttpStatus.OK, z.array(customerDataSchema));
  }
}
