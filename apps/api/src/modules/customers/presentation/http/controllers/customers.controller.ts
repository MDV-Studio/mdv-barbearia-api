import { UserRole } from '@mdv-barbearia-api/shared';
import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import { CurrentUser, Roles } from '../../../../../shared/presentation/http/decorators';
import { ListCustomersCommand } from '../../../application/commands/list-customers.command';
import { UpdateCustomerCommand } from '../../../application/commands/update-customer.command';
import { GetCustomerUseCase } from '../../../application/use-cases/get-customer.use-case';
import { ListCustomersUseCase } from '../../../application/use-cases/list-customers.use-case';
import { UpdateCustomerUseCase } from '../../../application/use-cases/update-customer.use-case';
import { CustomerDetailResponse } from '../responses/customer-detail.response';
import { CustomerResponse } from '../responses/customer.response';
import { CustomersListResponse } from '../responses/customers-list.response';

@Controller('admin/customers')
export class CustomersController {
  constructor(
    private readonly listCustomers: ListCustomersUseCase,
    private readonly getCustomer: GetCustomerUseCase,
    private readonly updateCustomer: UpdateCustomerUseCase,
  ) {}

  @Get()
  async list(@CurrentUser() user: AuthenticatedUser, @Query() query: unknown) {
    const data = await this.listCustomers.execute(user.tenantId, new ListCustomersCommand(query));
    return new CustomersListResponse(data);
  }

  @Get(':id')
  async get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return new CustomerDetailResponse(await this.getCustomer.execute(user, id));
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.RECEPTION)
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const data = await this.updateCustomer.execute(user.tenantId, id, new UpdateCustomerCommand(body));
    return new CustomerResponse(data);
  }
}
