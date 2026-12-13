import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { CUSTOMER_REPOSITORY, type CustomerRepository } from '../../domain/repositories/customer.repository';
import type { ListCustomersCommand } from '../commands/list-customers.command';

@Injectable()
export class ListCustomersUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepository,
  ) {}

  execute(tenantId: string, command: ListCustomersCommand) {
    return this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.customers.list(tenantId, command.props.search),
    );
  }
}
