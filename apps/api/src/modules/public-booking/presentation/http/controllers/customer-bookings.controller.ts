import { AppointmentStatus } from '@mdv-barbearia-api/shared';
import { Body, Controller, Delete, Get, Header, Headers, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { Public } from '../../../../../shared/presentation/http/decorators';
import { UpdateBookingRemindersUseCase } from '../../../../messaging/application/use-cases/update-booking-reminders.use-case';
import { UpdateAppointmentCommand } from '../../../../scheduling/application/commands/update-appointment.command';
import { ListCustomerAppointmentsUseCase } from '../../../../scheduling/application/use-cases/list-customer-appointments.use-case';
import { UpdateAppointmentUseCase } from '../../../../scheduling/application/use-cases/update-appointment.use-case';
import { AppointmentDetailResponse } from '../../../../scheduling/presentation/http/responses/appointment-detail.response';
import { RescheduleCustomerBookingCommand } from '../../../application/commands/reschedule-customer-booking.command';
import { AuthorizeCustomerUseCase } from '../../../application/use-cases/authorize-customer.use-case';
import { GetCustomerCancelPreviewUseCase } from '../../../application/use-cases/get-customer-cancel-preview.use-case';
import { CustomerBookingsListResponse } from '../responses/customer-bookings-list.response';
import { CustomerCancelPreviewResponse } from '../responses/customer-cancel-preview.response';

@Public()
@Controller('public/:slug/my-bookings')
export class CustomerBookingsController {
  constructor(
    private readonly authorize: AuthorizeCustomerUseCase,
    private readonly listAppointments: ListCustomerAppointmentsUseCase,
    private readonly cancelPreviewUseCase: GetCustomerCancelPreviewUseCase,
    private readonly updateAppointment: UpdateAppointmentUseCase,
    private readonly reminders: UpdateBookingRemindersUseCase,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Param('slug') slug: string, @Headers('authorization') authorization?: string) {
    const { tenantId, customerId } = await this.authorize.execute(slug, authorization);
    return new CustomerBookingsListResponse(await this.listAppointments.execute(tenantId, customerId));
  }

  @Get(':id/cancel-preview')
  @Header('Cache-Control', 'no-store')
  async cancelPreview(
    @Param('slug') slug: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('authorization') authorization?: string,
  ) {
    const { tenantId, customerId } = await this.authorize.execute(slug, authorization);
    return new CustomerCancelPreviewResponse(
      await this.cancelPreviewUseCase.execute(slug, tenantId, customerId, id),
    );
  }

  @Patch(':id/reschedule')
  @Header('Cache-Control', 'no-store')
  async reschedule(
    @Param('slug') slug: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Headers('authorization') authorization?: string,
  ) {
    const { tenantId, customerId, timezone } = await this.authorize.execute(slug, authorization);
    const command = new RescheduleCustomerBookingCommand(body);
    const result = await this.updateAppointment.forCustomer(tenantId, customerId, id, new UpdateAppointmentCommand(command.props));
    await this.reminders.execute(id, new Date(result.startsAt), timezone);
    return new AppointmentDetailResponse(result);
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  async cancel(
    @Param('slug') slug: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('authorization') authorization?: string,
  ) {
    const { tenantId, customerId } = await this.authorize.execute(slug, authorization);
    const command = new UpdateAppointmentCommand({
      status: AppointmentStatus.CANCELLED, cancelReason: 'Cancelado pelo cliente.',
    });
    const result = await this.updateAppointment.forCustomer(tenantId, customerId, id, command);
    await this.reminders.execute(id);
    return new AppointmentDetailResponse(result);
  }
}
