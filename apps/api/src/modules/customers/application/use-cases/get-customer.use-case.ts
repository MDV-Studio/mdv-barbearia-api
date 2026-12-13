import { UserRole } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { CUSTOMER_REPOSITORY, type CustomerRepository } from '../../domain/repositories/customer.repository';

@Injectable()
export class GetCustomerUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepository,
  ) {}

  execute(user: AuthenticatedUser, id: string) {
    return this.unitOfWork.runInTenantTransaction(user.tenantId, async () => {
      const customer = await this.findInTenantTransaction(user.tenantId, id);

      const history = user.role === UserRole.PROFESSIONAL && !user.professionalId
        ? { appointments: [], noShowCount: 0, totalSpentCents: 0, preferredPaymentMethods: [] }
        : await this.customers.history(
          user.tenantId,
          id,
          user.role === UserRole.PROFESSIONAL ? user.professionalId ?? undefined : undefined,
        );

      return { ...customer, ...history };
    });
  }

  async findInTenantTransaction(tenantId: string, id: string) {
    const customer = await this.customers.findById(tenantId, id);
    if (!customer) {
      throw new ResourceNotFoundError('Cliente não encontrado.');
    }
    return customer;
  }
}
