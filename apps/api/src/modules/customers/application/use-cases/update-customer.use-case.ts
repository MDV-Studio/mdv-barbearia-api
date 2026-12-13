import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { CUSTOMER_REPOSITORY, type CustomerRepository } from '../../domain/repositories/customer.repository';
import type { UpdateCustomerCommand } from '../commands/update-customer.command';

@Injectable()
export class UpdateCustomerUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepository,
  ) {}

  execute(tenantId: string, id: string, command: UpdateCustomerCommand) {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const customer = await this.customers.update(tenantId, id, command.props);
      if (!customer) {
        throw new ResourceNotFoundError('Cliente não encontrado.');
      }
      return customer;
    });
  }
}
