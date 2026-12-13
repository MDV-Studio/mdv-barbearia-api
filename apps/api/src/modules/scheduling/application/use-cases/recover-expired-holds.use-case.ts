import { Inject, Injectable } from '@nestjs/common';
import { UNIT_OF_WORK, type UnitOfWork } from '../../../../shared/domain/ports';
import { EXPIRED_HOLDS_REPOSITORY, type ExpiredHoldsRepository } from '../../domain/repositories/expired-holds.repository';
import { ExpireHoldUseCase } from './expire-hold.use-case';

@Injectable()
export class RecoverExpiredHoldsUseCase {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(EXPIRED_HOLDS_REPOSITORY) private readonly holds: ExpiredHoldsRepository,
    private readonly expire: ExpireHoldUseCase,
  ) {}

  async execute() {
    const now = new Date();
    let after: string | undefined;
    while (true) {
      const tenants = await this.holds.tenantIds(after);
      if (tenants.length === 0) {
        return;
      }
      for (const tenantId of tenants) {
        const expired = await this.unitOfWork.runInTenantTransaction(tenantId, () =>
          this.holds.findExpired(tenantId, now),
        );
        for (const appointment of expired) {
          await this.expire.execute(appointment, now);
        }
      }
      after = tenants.at(-1);
    }
  }
}
