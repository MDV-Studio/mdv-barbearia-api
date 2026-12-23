import { Body, Controller, Get, Head, Header, Headers, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Public } from '../../../../../shared/presentation/http/decorators';
import { CreatePublicBookingCommand } from '../../../../scheduling/application/commands/create-public-booking.command';
import { AvailabilityResponse } from '../../../../scheduling/presentation/http/responses/availability.response';
import { PublicAvailabilityCommand } from '../../../application/commands/public-availability.command';
import { PublicAvailabilityDaysCommand } from '../../../application/commands/public-availability-days.command';
import { PublicQuoteCommand } from '../../../application/commands/public-quote.command';
import { CreatePublicBookingUseCase } from '../../../application/use-cases/create-public-booking.use-case';
import { GetPublicAvailabilityDaysUseCase } from '../../../application/use-cases/get-public-availability-days.use-case';
import { GetPublicAvailabilityUseCase } from '../../../application/use-cases/get-public-availability.use-case';
import { GetPublicBookingStatusUseCase } from '../../../application/use-cases/get-public-booking-status.use-case';
import { GetPublicQuoteUseCase } from '../../../application/use-cases/get-public-quote.use-case';
import { GetStorefrontUseCase } from '../../../application/use-cases/get-storefront.use-case';
import { ResolvePublicTenantUseCase } from '../../../application/use-cases/resolve-public-tenant.use-case';
import { PublicAvailabilityDaysResponse } from '../responses/public-availability-days.response';
import { PublicBookingCreatedResponse } from '../responses/public-booking-created.response';
import { PublicBookingStatusResponse } from '../responses/public-booking-status.response';
import { PublicQuoteResponse } from '../responses/public-quote.response';
import { StorefrontResponse } from '../responses/storefront.response';

@Public()
@Controller('public/:slug')
export class PublicBookingController {
  constructor(
    private readonly resolveTenant: ResolvePublicTenantUseCase,
    private readonly storefront: GetStorefrontUseCase,
    private readonly availability: GetPublicAvailabilityUseCase,
    private readonly availabilityDays: GetPublicAvailabilityDaysUseCase,
    private readonly quoteBooking: GetPublicQuoteUseCase,
    private readonly createBooking: CreatePublicBookingUseCase,
    private readonly bookingStatus: GetPublicBookingStatusUseCase,
  ) {}

  @Head()
  @HttpCode(HttpStatus.NO_CONTENT)
  async exists(@Param('slug') slug: string): Promise<void> {
    await this.resolveTenant.execute(slug);
  }

  @Get()
  async getStorefront(@Param('slug') slug: string) {
    return new StorefrontResponse(await this.storefront.execute(slug));
  }

  @Get('availability')
  async getAvailability(@Param('slug') slug: string, @Query() query: unknown) {
    return new AvailabilityResponse(await this.availability.execute(slug, new PublicAvailabilityCommand(query)));
  }

  @Get('availability/days')
  async getAvailabilityDays(@Param('slug') slug: string, @Query() query: unknown) {
    return new PublicAvailabilityDaysResponse(
      await this.availabilityDays.execute(slug, new PublicAvailabilityDaysCommand(query)),
    );
  }

  @Post('quote')
  @HttpCode(HttpStatus.OK)
  async quote(@Param('slug') slug: string, @Body() body: unknown) {
    return new PublicQuoteResponse(await this.quoteBooking.execute(slug, new PublicQuoteCommand(body)));
  }

  @Post('bookings')
  @Header('Cache-Control', 'no-store')
  async create(
    @Param('slug') slug: string,
    @Headers('idempotency-key') key: unknown,
    @Body() body: unknown,
  ) {
    return new PublicBookingCreatedResponse(
      await this.createBooking.execute(slug, new CreatePublicBookingCommand(key, body)),
    );
  }

  @Get('bookings/:id/status')
  @Header('Cache-Control', 'no-store')
  async status(
    @Param('slug') slug: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('authorization') authorization?: string,
  ) {
    return new PublicBookingStatusResponse(await this.bookingStatus.execute(slug, id, authorization));
  }
}
