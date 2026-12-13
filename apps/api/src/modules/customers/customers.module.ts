import { Module } from '@nestjs/common';
import { FindCustomerByPhoneUseCase } from './application/use-cases/find-customer-by-phone.use-case';
import { FindOrCreateCustomerUseCase } from './application/use-cases/find-or-create-customer.use-case';
import { GetCustomerUseCase } from './application/use-cases/get-customer.use-case';
import { ListCustomersUseCase } from './application/use-cases/list-customers.use-case';
import { UpdateCustomerUseCase } from './application/use-cases/update-customer.use-case';
import { CUSTOMER_REPOSITORY } from './domain/repositories/customer.repository';
import { CustomerPrismaRepository } from './infra/persistence/prisma/customer.prisma.repository';
import { CustomersController } from './presentation/http/controllers/customers.controller';

@Module({
  controllers: [CustomersController],
  providers: [
    { provide: CUSTOMER_REPOSITORY, useClass: CustomerPrismaRepository },
    FindOrCreateCustomerUseCase,
    FindCustomerByPhoneUseCase,
    GetCustomerUseCase,
    ListCustomersUseCase,
    UpdateCustomerUseCase,
  ],
  exports: [FindOrCreateCustomerUseCase, FindCustomerByPhoneUseCase, GetCustomerUseCase],
})
export class CustomersModule {}
