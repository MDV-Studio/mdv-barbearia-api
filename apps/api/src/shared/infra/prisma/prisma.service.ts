import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaClient, type Prisma } from '@prisma/client';
import { LogLevel } from '../../domain/enums';
import { StructuredLoggerService } from '../logging/structured-logger.service';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly baseClient = new PrismaClient();
  private readonly transactionStorage =
    new AsyncLocalStorage<Prisma.TransactionClient>();

  constructor(private readonly logger: StructuredLoggerService) {}

  async onModuleInit(): Promise<void> {
    await this.baseClient.$connect();
    this.logger.logInfra(
      LogLevel.INFO,
      'Conexão com PostgreSQL estabelecida.',
      PrismaService.name,
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.baseClient.$disconnect();
    this.logger.logInfra(
      LogLevel.INFO,
      'Conexão com PostgreSQL encerrada.',
      PrismaService.name,
    );
  }

  get client(): Prisma.TransactionClient | PrismaClient {
    return this.transactionStorage.getStore() ?? this.baseClient;
  }

  $transaction<TResult>(
    fn: (tx: Prisma.TransactionClient) => Promise<TResult>,
  ): Promise<TResult> {
    return this.baseClient.$transaction(fn);
  }

  runWithTransactionClient<TResult>(
    tx: Prisma.TransactionClient,
    work: () => Promise<TResult>,
  ): Promise<TResult> {
    return this.transactionStorage.run(tx, work);
  }
}
