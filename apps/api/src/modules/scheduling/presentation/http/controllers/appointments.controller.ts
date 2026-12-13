import { UserRole } from '@mdv-barbearia-api/shared';
import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Permission } from '../../../../../shared/domain/enums';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import { CurrentUser, RequirePermissions, Roles } from '../../../../../shared/presentation/http/decorators';
import { AddAppointmentItemCommand } from '../../../application/commands/add-appointment-item.command';
import { ApplyManualDiscountCommand } from '../../../application/commands/apply-manual-discount.command';
import { CreateAdminBookingCommand } from '../../../application/commands/create-admin-booking.command';
import { GetAvailabilityCommand } from '../../../application/commands/get-availability.command';
import { ListAppointmentsCommand } from '../../../application/commands/list-appointments.command';
import { UpdateAppointmentCommand } from '../../../application/commands/update-appointment.command';
import { AddAppointmentItemUseCase } from '../../../application/use-cases/add-appointment-item.use-case';
import { ApplyManualDiscountUseCase } from '../../../application/use-cases/apply-manual-discount.use-case';
import { CreateBookingUseCase } from '../../../application/use-cases/create-booking.use-case';
import { GetAvailabilityUseCase } from '../../../application/use-cases/get-availability.use-case';
import { GetAppointmentUseCase } from '../../../application/use-cases/get-appointment.use-case';
import { ListAppointmentsUseCase } from '../../../application/use-cases/list-appointments.use-case';
import { UpdateAppointmentUseCase } from '../../../application/use-cases/update-appointment.use-case';
import { AppointmentDetailResponse } from '../responses/appointment-detail.response';
import { AppointmentsListResponse } from '../responses/appointments-list.response';
import { AvailabilityResponse } from '../responses/availability.response';
import { BookingCreatedResponse } from '../responses/booking-created.response';

@Controller('admin/appointments')
export class AppointmentsController {
  constructor(
    private readonly getAvailability: GetAvailabilityUseCase,
    private readonly createBooking: CreateBookingUseCase,
    private readonly listAppointments: ListAppointmentsUseCase,
    private readonly getAppointment: GetAppointmentUseCase,
    private readonly updateAppointment: UpdateAppointmentUseCase,
    private readonly addAppointmentItem: AddAppointmentItemUseCase,
    private readonly applyManualDiscount: ApplyManualDiscountUseCase,
  ) {}

  @Get('availability')
  async availability(@CurrentUser() user: AuthenticatedUser, @Query() query: unknown) {
    const data = await this.getAvailability.execute(user, new GetAvailabilityCommand(query));
    return new AvailabilityResponse(data);
  }

  @Get()
  async list(@CurrentUser() user: AuthenticatedUser, @Query() query: unknown) {
    return new AppointmentsListResponse(await this.listAppointments.execute(user, new ListAppointmentsCommand(query)));
  }

  @Get(':id')
  async get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return new AppointmentDetailResponse(await this.getAppointment.execute(user, id));
  }

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Headers('idempotency-key') key: unknown,
    @Body() body: unknown,
  ) {
    const result = await this.createBooking.execute(user, new CreateAdminBookingCommand(key, body));
    return new BookingCreatedResponse(result);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return new AppointmentDetailResponse(await this.updateAppointment.execute(user, id, new UpdateAppointmentCommand(body)));
  }

  @Post(':id/items')
  @HttpCode(HttpStatus.OK)
  async addItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return new AppointmentDetailResponse(await this.addAppointmentItem.execute(user, id, new AddAppointmentItemCommand(body)));
  }

  @Post(':id/manual-discount')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.OWNER, UserRole.RECEPTION)
  @RequirePermissions(Permission.MANUAL_DISCOUNT_APPLY)
  async manualDiscount(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return new AppointmentDetailResponse(await this.applyManualDiscount.execute(user, id, new ApplyManualDiscountCommand(body)));
  }
}
