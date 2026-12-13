import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';
import { FindOrCreateCustomerCommand } from '../../../customers/application/commands/find-or-create-customer.command';
import { FindCustomerByPhoneUseCase } from '../../../customers/application/use-cases/find-customer-by-phone.use-case';
import { FindOrCreateCustomerUseCase } from '../../../customers/application/use-cases/find-or-create-customer.use-case';
import type { WhatsappInboundDispatchInput } from '../../../messaging/domain/gateways';
import { CreateWhatsappBookingCommand } from '../../../scheduling/application/commands/create-whatsapp-booking.command';
import { GetAvailabilityCommand } from '../../../scheduling/application/commands/get-availability.command';
import { CreateBookingUseCase } from '../../../scheduling/application/use-cases/create-booking.use-case';
import { GetAvailabilityUseCase } from '../../../scheduling/application/use-cases/get-availability.use-case';
import { QuoteBookingUseCase } from '../../../scheduling/application/use-cases/quote-booking.use-case';
import { BookingPriceChangedError } from '../../../scheduling/domain/errors/booking-price-changed.error';
import { BotHandoffStatus, BotState } from '../../domain/enums';
import type { BotBookingResult } from '../../domain/interfaces/bot-booking-result.interface';
import type { BotSlotOption } from '../../domain/interfaces/bot-slot-option.interface';
import { botLocalDates } from '../../domain/services/bot-local-dates';
import { isBotNavigation, type BotMachineInput } from '../../domain/services/deterministic-bot-state-machine';

@Injectable()
export class PrepareBotBookingUseCase {
  constructor(
    private readonly availability: GetAvailabilityUseCase,
    private readonly quote: QuoteBookingUseCase,
    private readonly createBooking: CreateBookingUseCase,
    private readonly findCustomer: FindCustomerByPhoneUseCase,
    private readonly createCustomer: FindOrCreateCustomerUseCase,
  ) {}

  async execute(input: WhatsappInboundDispatchInput, machine: BotMachineInput): Promise<BotBookingResult | undefined> {
    const text = (input.text ?? '').trim();
    const { catalog, context, currentState, handoffStatus } = machine;
    const serviceId = context.serviceId;
    if (handoffStatus === BotHandoffStatus.HUMAN_HANDOFF || !serviceId || isBotNavigation(text, input.interactiveId)) {
      return;
    }

    const date = input.interactiveId?.startsWith('date:') ? input.interactiveId.slice(5) : null;
    if (currentState === BotState.ESCOLHER_DATA && date &&
        botLocalDates(machine.now ?? new Date(), catalog.timezone).includes(date)) {
      return { slots: await this.slots(input.tenantId, machine, date, serviceId) };
    }

    if (currentState === BotState.ESCOLHER_HORARIO) {
      const slot = context.slots?.find(({ id }) => input.interactiveId === id);
      if (!slot) {
        return;
      }
      try {
        const pricing = await this.quote.execute(input.tenantId, slot.professionalId, [serviceId]);
        return { quoteCents: pricing.onSite.totalNetCents };
      } catch (error) {
        if (error instanceof DomainError && error.code === DomainErrorCode.RESOURCE_NOT_FOUND) {
          return {};
        }
        throw error;
      }
    }

    const selectingPayment = currentState === BotState.ESCOLHER_PAGAMENTO && input.interactiveId === 'pay:on_site';
    const enteringName = currentState === BotState.INFORMAR_NOME && !input.interactiveId && text.length > 0;
    if ((!selectingPayment && !enteringName) || !context.selectedProfessionalId ||
        !context.selectedSlotIso || !context.selectedDate || context.quotedTotalCents === undefined) {
      return;
    }

    const known = await this.findCustomer.execute(input.tenantId, input.fromPhoneE164);
    if (!known && !enteringName) {
      return { needsName: true };
    }
    const customer = known ?? await this.createCustomer.execute(
      input.tenantId,
      new FindOrCreateCustomerCommand({ name: text, phoneE164: input.fromPhoneE164 }),
      'whatsapp',
    );

    try {
      const result = await this.createBooking.bookOnSite(
        input.tenantId,
        new CreateWhatsappBookingCommand(this.bookingKey(input), {
          customerId: customer.id,
          professionalId: context.selectedProfessionalId,
          serviceIds: [serviceId],
          startsAt: context.selectedSlotIso,
          expectedTotalCents: context.quotedTotalCents,
        }),
      );
      return { confirmed: { id: result.id, customerId: customer.id, totalNetCents: result.totalNetCents } };
    } catch (error) {
      if (error instanceof BookingPriceChangedError) {
        return { quoteCents: error.totalNetCents };
      }
      if (!(error instanceof DomainError) || (
        error.code !== DomainErrorCode.SLOT_UNAVAILABLE && error.code !== DomainErrorCode.RESOURCE_NOT_FOUND
      )) {
        throw error;
      }
      const slots = await this.slots(input.tenantId, machine, context.selectedDate, serviceId);
      return { slots: slots.filter((slot) => slot.startsAt !== context.selectedSlotIso ||
        slot.professionalId !== context.selectedProfessionalId) };
    }
  }

  private async slots(tenantId: string, { context, catalog }: BotMachineInput, date: string, serviceId: string) {
    const professionals = catalog.professionals.filter(({ id, serviceIds }) =>
      serviceIds.includes(serviceId) && (!context.professionalId || context.professionalId === id),
    );
    const formatter = new Intl.DateTimeFormat('pt-BR', { timeZone: catalog.timezone, hour: '2-digit', minute: '2-digit' });
    const slots: BotSlotOption[] = [];
    for (const professional of professionals) {
      try {
        const result = await this.availability.forProfessional(
          tenantId, new GetAvailabilityCommand({ date, professionalId: professional.id, serviceIds: [serviceId] }),
        );
        for (const { startsAt, professionalId } of result.slots) {
          slots.push({
            id: `slot:${professionalId}:${startsAt}`,
            professionalId,
            professionalName: professional.name,
            startsAt,
            label: formatter.format(new Date(startsAt)),
          });
        }
      } catch (error) {
        if (!(error instanceof DomainError) || error.code !== DomainErrorCode.RESOURCE_NOT_FOUND) {
          throw error;
        }
      }
    }
    return slots.sort((left, right) => left.startsAt.localeCompare(right.startsAt)).slice(0, 10);
  }

  private bookingKey(input: WhatsappInboundDispatchInput): string {
    const bytes = createHash('sha256').update(`bot-booking:${input.tenantId}:${input.waMessageId}`).digest();
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = bytes.subarray(0, 16).toString('hex');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  }
}
