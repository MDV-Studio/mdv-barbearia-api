import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { CUSTOMER_REPOSITORY, type CustomerRepository } from '../../domain/repositories/customer.repository';

@Injectable()
export class FindCustomerByPhoneUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepository,
  ) {}

  execute(tenantId: string, phoneE164: string) {
    return this.unitOfWork.runInTenantTransaction(tenantId, () => this.customers.findByPhone(tenantId, phoneE164));
  }
}
