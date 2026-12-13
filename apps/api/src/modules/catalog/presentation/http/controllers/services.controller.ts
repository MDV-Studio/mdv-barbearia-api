import { UserRole } from '@mdv-barbearia-api/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Permission } from '../../../../../shared/domain/enums';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../../../../shared/presentation/http/decorators';
import {
  CreateServiceCommand,
  UpdateServiceCommand,
} from '../../../application/commands';
import {
  CreateServiceUseCase,
  DeactivateServiceUseCase,
  ListServicesUseCase,
  UpdateServiceUseCase,
} from '../../../application/use-cases';
import type { ServiceItem } from '../../../domain/entities';
import { ServiceResponse, ServicesListResponse } from '../responses';
import type { ServiceData } from '../schemas';

@Controller('admin/services')
export class ServicesController {
  constructor(
    private readonly listServicesUseCase: ListServicesUseCase,
    private readonly createServiceUseCase: CreateServiceUseCase,
    private readonly updateServiceUseCase: UpdateServiceUseCase,
    private readonly deactivateServiceUseCase: DeactivateServiceUseCase,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('includeInactive') includeInactive?: string,
  ): Promise<ServicesListResponse> {
    const items = await this.listServicesUseCase.execute(
      user.tenantId,
      includeInactive === 'true',
    );

    return new ServicesListResponse({
      items: items.map((item) => this.serialize(item)),
      total: items.length,
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.CATALOG_MANAGE)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<ServiceResponse> {
    const command = new CreateServiceCommand(body);
    const created = await this.createServiceUseCase.execute(
      user.tenantId,
      user.userId,
      command,
    );

    return new ServiceResponse(
      this.serialize(created),
      'Serviço criado com sucesso.',
      HttpStatus.CREATED,
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.CATALOG_MANAGE)
  @Patch(':id')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ): Promise<ServiceResponse> {
    const command = new UpdateServiceCommand(body);
    const updated = await this.updateServiceUseCase.execute(
      user.tenantId,
      id,
      user.userId,
      command,
    );

    return new ServiceResponse(
      this.serialize(updated),
      'Serviço atualizado com sucesso.',
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.CATALOG_MANAGE)
  @Delete(':id')
  async deactivate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ServiceResponse> {
    const deactivated = await this.deactivateServiceUseCase.execute(
      user.tenantId,
      id,
      user.userId,
    );

    return new ServiceResponse(
      this.serialize(deactivated),
      'Serviço desativado com sucesso.',
    );
  }

  private serialize(item: ServiceItem): ServiceData {
    return {
      ...item,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }
}
