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
  Put,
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
  CreateProfessionalCommand,
  CreateTimeOffCommand,
  ListTimeOffsCommand,
  SetProfessionalServicesCommand,
  SetWorkingHoursCommand,
  UpdateProfessionalCommand,
} from '../../../application/commands';
import {
  CreateProfessionalUseCase,
  CreateTimeOffUseCase,
  DeleteTimeOffUseCase,
  ListProfessionalsUseCase,
  ListTimeOffsUseCase,
  SetProfessionalServicesUseCase,
  SetWorkingHoursUseCase,
  UpdateProfessionalUseCase,
} from '../../../application/use-cases';
import type { Professional } from '../../../domain/entities';
import {
  ProfessionalResponse,
  ProfessionalServicesListResponse,
  ProfessionalsListResponse,
  TimeOffDeletedResponse,
  TimeOffResponse,
  TimeOffsListResponse,
  WorkingHoursListResponse,
} from '../responses';
import type { ProfessionalData } from '../schemas';

@Controller('admin/professionals')
export class ProfessionalsController {
  constructor(
    private readonly listProfessionalsUseCase: ListProfessionalsUseCase,
    private readonly createProfessionalUseCase: CreateProfessionalUseCase,
    private readonly updateProfessionalUseCase: UpdateProfessionalUseCase,
    private readonly setProfessionalServicesUseCase: SetProfessionalServicesUseCase,
    private readonly setWorkingHoursUseCase: SetWorkingHoursUseCase,
    private readonly listTimeOffsUseCase: ListTimeOffsUseCase,
    private readonly createTimeOffUseCase: CreateTimeOffUseCase,
    private readonly deleteTimeOffUseCase: DeleteTimeOffUseCase,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('includeInactive') includeInactive?: string,
  ): Promise<ProfessionalsListResponse> {
    const items = await this.listProfessionalsUseCase.execute(
      user.tenantId,
      includeInactive === 'true',
    );

    return new ProfessionalsListResponse({
      items: items.map((item) => this.serializeProfessional(item)),
      total: items.length,
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.STAFF_MANAGE)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<ProfessionalResponse> {
    const command = new CreateProfessionalCommand(body);
    const created = await this.createProfessionalUseCase.execute(
      user.tenantId,
      command,
    );

    return new ProfessionalResponse(
      this.serializeProfessional(created),
      'Profissional criado com sucesso.',
      HttpStatus.CREATED,
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.STAFF_MANAGE)
  @Patch(':id')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ): Promise<ProfessionalResponse> {
    const command = new UpdateProfessionalCommand(body);
    const updated = await this.updateProfessionalUseCase.execute(
      user.tenantId,
      id,
      command,
    );

    return new ProfessionalResponse(
      this.serializeProfessional(updated),
      'Profissional atualizado com sucesso.',
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.STAFF_MANAGE)
  @Put(':id/services')
  async setServices(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ): Promise<ProfessionalServicesListResponse> {
    const command = new SetProfessionalServicesCommand(body);
    const items = await this.setProfessionalServicesUseCase.execute(
      user.tenantId,
      id,
      command,
    );

    return new ProfessionalServicesListResponse({
      items: items.map((item) => ({
        id: item.id,
        professionalId: item.professionalId,
        serviceId: item.serviceId,
        durationOverrideMin: item.durationOverrideMin,
        priceOverrideCents: item.priceOverrideCents,
      })),
      total: items.length,
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.STAFF_MANAGE)
  @Put(':id/working-hours')
  async setWorkingHours(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ): Promise<WorkingHoursListResponse> {
    const command = new SetWorkingHoursCommand(body);
    const items = await this.setWorkingHoursUseCase.execute(
      user.tenantId,
      id,
      command,
    );

    return new WorkingHoursListResponse({
      items: items.map((item) => ({
        id: item.id,
        professionalId: item.professionalId,
        weekday: item.weekday,
        startTime: item.startTime,
        endTime: item.endTime,
        breakStart: item.breakStart,
        breakEnd: item.breakEnd,
      })),
      total: items.length,
    });
  }

  @Get(':id/time-off')
  async listTimeOffs(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: unknown,
  ): Promise<TimeOffsListResponse> {
    const command = new ListTimeOffsCommand(query);
    const items = await this.listTimeOffsUseCase.execute(user, id, command);

    return new TimeOffsListResponse({
      items: items.map((item) => ({
        id: item.id,
        tenantId: item.tenantId,
        professionalId: item.professionalId,
        startsAt: item.startsAt.toISOString(),
        endsAt: item.endsAt.toISOString(),
        reason: item.reason,
        createdAt: item.createdAt.toISOString(),
      })),
      total: items.length,
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.STAFF_MANAGE)
  @Post(':id/time-off')
  @HttpCode(HttpStatus.CREATED)
  async createTimeOff(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ): Promise<TimeOffResponse> {
    const command = new CreateTimeOffCommand(body);
    const created = await this.createTimeOffUseCase.execute(
      user.tenantId,
      id,
      command,
    );

    return new TimeOffResponse({
      id: created.id,
      tenantId: created.tenantId,
      professionalId: created.professionalId,
      startsAt: created.startsAt.toISOString(),
      endsAt: created.endsAt.toISOString(),
      reason: created.reason,
      createdAt: created.createdAt.toISOString(),
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.STAFF_MANAGE)
  @Delete(':id/time-off/:timeOffId')
  async deleteTimeOff(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('timeOffId', new ParseUUIDPipe()) timeOffId: string,
  ): Promise<TimeOffDeletedResponse> {
    await this.deleteTimeOffUseCase.execute(user.tenantId, id, timeOffId);
    return new TimeOffDeletedResponse();
  }

  private serializeProfessional(item: Professional): ProfessionalData {
    return {
      ...item,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }
}
