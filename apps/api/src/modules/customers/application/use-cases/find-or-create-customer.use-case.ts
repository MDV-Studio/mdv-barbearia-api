import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { CUSTOMER_REPOSITORY, type CustomerRepository } from '../../domain/repositories/customer.repository';
import type { FindOrCreateCustomerCommand } from '../commands/find-or-create-customer.command';

@Injectable()
export class FindOrCreateCustomerUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepository,
  ) {}

  execute(tenantId: string, command: FindOrCreateCustomerCommand, consentSource: string) {
    return this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.executeInTenantTransaction(tenantId, command, consentSource),
    );
  }

  executeInTenantTransaction(tenantId: string, command: FindOrCreateCustomerCommand, consentSource: string) {
    return this.customers.findOrCreate(tenantId, command.props, consentSource);
  }
}
