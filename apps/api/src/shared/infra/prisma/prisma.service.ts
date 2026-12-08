import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaClient, type Prisma } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly transactionStorage =
    new AsyncLocalStorage<Prisma.TransactionClient>();

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /**
   * Retorna o TransactionClient ativo (com RLS `app.tenant_id` setado) quando dentro
   * de uma transação do `PrismaUnitOfWork`, ou o cliente raiz fora de transação.
   */
  get client(): Prisma.TransactionClient | PrismaClient {
    return this.transactionStorage.getStore() ?? this;
  }

  runWithTransactionClient<TResult>(
    tx: Prisma.TransactionClient,
    work: () => Promise<TResult>,
  ): Promise<TResult> {
    return this.transactionStorage.run(tx, work);
  }
}
