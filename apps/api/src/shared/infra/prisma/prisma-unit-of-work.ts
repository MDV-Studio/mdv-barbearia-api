import { Injectable } from '@nestjs/common';
import type { UnitOfWork } from '../../domain/ports';
import { PrismaService } from './prisma.service';

@Injectable()
export class PrismaUnitOfWork implements UnitOfWork {
  constructor(private readonly prisma: PrismaService) {}

  runInTenantTransaction<TResult>(
    tenantId: string,
    work: () => Promise<TResult>,
  ): Promise<TResult> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
      return this.prisma.runWithTransactionClient(tx, work);
    });
  }

  runInTransaction<TResult>(work: () => Promise<TResult>): Promise<TResult> {
    return this.prisma.$transaction((tx) =>
      this.prisma.runWithTransactionClient(tx, work),
    );
  }
}
