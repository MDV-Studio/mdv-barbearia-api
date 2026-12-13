import { formatBRL } from '@mdv-barbearia-api/shared';
import { BotHandoffStatus, BotState } from '../enums';
import type { BotReplyAction, BotSessionContext, BotTenantCatalogSnapshot, BotTransitionResult } from '../interfaces';
import type { BotBookingResult } from '../interfaces/bot-booking-result.interface';
import type { BotSlotOption } from '../interfaces/bot-slot-option.interface';
import { botLocalDates } from './bot-local-dates';

export interface BotMachineInput {
  currentState: BotState;
  handoffStatus: BotHandoffStatus;
  context: BotSessionContext;
  text: string | null;
  interactiveId: string | null;
  contactName: string | null;
  catalog: BotTenantCatalogSnapshot;
  now?: Date;
  booking?: BotBookingResult;
}

const HANDOFF_KEYWORDS = /^(atendente|humano|falar com atendente|ajuda)$/i;

export function isBotNavigation(text: string, interactiveId: string | null): boolean {
  return interactiveId === 'menu:home' || interactiveId === 'menu:handoff' ||
    /^menu$/i.test(text) || HANDOFF_KEYWORDS.test(text);
}

function mainMenu(tenantName: string, contactName: string | null): BotReplyAction {
  return {
    kind: 'buttons',
    body: `${contactName ? `Olá, ${contactName}!` : 'Olá!'} Bem-vindo à *${tenantName}*. Como posso ajudar?`,
    buttons: [
      { id: 'menu:book', title: 'Agendar horário' },
      { id: 'menu:my_bookings', title: 'Meus horários' },
      { id: 'menu:handoff', title: 'Falar com atendente' },
    ],
  };
}

function datesReply(now: Date, timezone: string, body = 'Qual dia fica melhor para você?'): BotReplyAction {
  const format = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: '2-digit' });
  return {
    kind: 'list',
    body,
    buttonText: 'Escolher dia',
    sections: [{
      title: 'Próximos dias',
      rows: botLocalDates(now, timezone).map((date, index) => ({
        id: `date:${date}`,
        title: index === 0 ? 'Hoje' : index === 1 ? 'Amanhã' : format.format(new Date(date)),
        description: date,
      })),
    }],
  };
}

function slotReply(date: string, slots: BotSlotOption[]): BotReplyAction {
  return {
    kind: 'list',
    body: `Horários disponíveis para *${date}*:`,
    buttonText: 'Escolher horário',
    sections: [{
      title: 'Horários',
      rows: slots.map(({ id, label, professionalName }) => ({ id, title: label, description: professionalName.slice(0, 72) })),
    }],
  };
}

function transition(nextState: BotState, context: BotSessionContext, ...replies: BotReplyAction[]): BotTransitionResult {
  return { nextState, handoffStatus: BotHandoffStatus.BOT, context: { ...context, invalidAttempts: 0 }, replies };
}

function handoff(context: BotSessionContext): BotTransitionResult {
  return {
    nextState: BotState.HUMAN_HANDOFF,
    handoffStatus: BotHandoffStatus.HUMAN_HANDOFF,
    context: { ...context, invalidAttempts: 0 },
    replies: [{ kind: 'text', body: 'Transferi sua conversa para nossa equipe. Um atendente responderá por aqui.' }],
  };
}

function invalid(input: BotMachineInput, body: string): BotTransitionResult {
  const invalidAttempts = input.context.invalidAttempts + 1;
  if (invalidAttempts >= 3) {
    return handoff(input.context);
  }
  return {
    nextState: input.currentState,
    handoffStatus: BotHandoffStatus.BOT,
    context: { ...input.context, invalidAttempts },
    replies: [{ kind: 'text', body }],
  };
}

export function runDeterministicBotStateMachine(input: BotMachineInput): BotTransitionResult {
  const { currentState, handoffStatus, context, interactiveId, contactName, catalog, now = new Date(), booking } = input;
  const text = (input.text ?? '').trim();

  if (handoffStatus === BotHandoffStatus.HUMAN_HANDOFF) {
    return { nextState: BotState.HUMAN_HANDOFF, handoffStatus, context, replies: [] };
  }
  if (interactiveId === 'menu:handoff' || HANDOFF_KEYWORDS.test(text)) {
    return handoff(context);
  }
  const empty = { invalidAttempts: 0 };
  if (currentState === BotState.IDLE || currentState === BotState.AGUARDANDO_PIX ||
      interactiveId === 'menu:home' || /^menu$/i.test(text)) {
    return transition(BotState.MENU_PRINCIPAL, empty, mainMenu(catalog.tenantName, contactName));
  }

  if (currentState === BotState.MENU_PRINCIPAL) {
    if (interactiveId === 'menu:my_bookings') {
      return transition(BotState.MENU_PRINCIPAL, empty, {
        kind: 'buttons',
        body: `Consulte, remarque ou cancele suas reservas na área do cliente: /${catalog.tenantSlug}/meus-agendamentos.`,
        buttons: [
          { id: 'menu:book', title: 'Novo agendamento' },
          { id: 'menu:handoff', title: 'Falar com atendente' },
        ],
      });
    }
    if (interactiveId !== 'menu:book' && !/^agendar/i.test(text)) {
      return invalid(input, 'Escolha uma das opções do menu.');
    }
    if (catalog.services.length === 0) {
      return handoff(context);
    }
    return transition(BotState.ESCOLHER_SERVICO, empty, {
      kind: 'list',
      body: 'Escolha o serviço que deseja agendar:',
      buttonText: 'Ver serviços',
      sections: [{
        title: 'Serviços disponíveis',
        rows: catalog.services.slice(0, 10).map(({ id, name, durationMin }) => ({
          id: `svc:${id}`, title: name.slice(0, 24), description: `${durationMin} min`,
        })),
      }],
    });
  }

  if (currentState === BotState.ESCOLHER_SERVICO) {
    const service = catalog.services.find(({ id }) => interactiveId === `svc:${id}`);
    if (!service) {
      return invalid(input, 'Selecione um serviço na lista.');
    }
    const professionals = catalog.professionals.filter(({ serviceIds }) => serviceIds.includes(service.id));
    if (professionals.length === 0) {
      return transition(BotState.ESCOLHER_SERVICO, empty, {
        kind: 'text', body: 'Nenhum profissional está disponível para esse serviço. Escolha outro serviço.',
      });
    }
    return transition(BotState.ESCOLHER_PROFISSIONAL, {
      ...empty, serviceId: service.id, serviceName: service.name,
    }, {
      kind: 'list',
      body: `Com qual profissional você prefere agendar *${service.name}*?`,
      buttonText: 'Escolher barbeiro',
      sections: [{
        title: 'Equipe',
        rows: [
          { id: 'prof:any', title: 'Qualquer disponível' },
          ...professionals.slice(0, 9).map(({ id, name }) => ({ id: `prof:${id}`, title: name.slice(0, 24) })),
        ],
      }],
    });
  }

  if (currentState === BotState.ESCOLHER_PROFISSIONAL) {
    const professional = catalog.professionals.find(({ id, serviceIds }) =>
      interactiveId === `prof:${id}` && serviceIds.includes(context.serviceId ?? ''),
    );
    if (interactiveId !== 'prof:any' && !professional) {
      return invalid(input, 'Selecione o profissional na lista.');
    }
    return transition(BotState.ESCOLHER_DATA, {
      ...context, professionalId: professional?.id ?? null,
    }, datesReply(now, catalog.timezone));
  }

  if (currentState === BotState.ESCOLHER_DATA) {
    const date = interactiveId?.startsWith('date:') ? interactiveId.slice(5) : null;
    if (!date || !botLocalDates(now, catalog.timezone).includes(date)) {
      return invalid(input, 'Selecione uma data na lista.');
    }
    if (!booking?.slots?.length) {
      return transition(currentState, context, datesReply(now, catalog.timezone, 'Não há horários para essa data. Escolha outro dia.'));
    }
    return transition(BotState.ESCOLHER_HORARIO, {
      ...context, selectedDate: date, slots: booking.slots,
    }, slotReply(date, booking.slots));
  }

  if (currentState === BotState.ESCOLHER_HORARIO) {
    const slot = context.slots?.find(({ id }) => interactiveId === id);
    if (!slot || booking?.quoteCents === undefined) {
      if (slot) {
        return transition(BotState.ESCOLHER_DATA, context, datesReply(now, catalog.timezone, 'Esse horário não está mais disponível. Escolha uma data.'));
      }
      return invalid(input, 'Selecione um horário na lista.');
    }
    return transition(BotState.ESCOLHER_PAGAMENTO, {
      ...context, selectedProfessionalId: slot.professionalId,
      selectedSlotIso: slot.startsAt, selectedSlotLabel: slot.label, professionalName: slot.professionalName,
      quotedTotalCents: booking.quoteCents,
    }, {
      kind: 'buttons',
      body: `*${context.serviceName}* com *${slot.professionalName}* em ${context.selectedDate} às ${slot.label}.\nPagar na barbearia: *${formatBRL(booking.quoteCents)}*`,
      buttons: [{ id: 'pay:on_site', title: 'Confirmar reserva' }, { id: 'menu:home', title: 'Voltar ao menu' }],
    });
  }

  if (currentState === BotState.ESCOLHER_PAGAMENTO || currentState === BotState.INFORMAR_NOME) {
    if (booking?.quoteCents !== undefined) {
      return transition(BotState.ESCOLHER_PAGAMENTO, { ...context, quotedTotalCents: booking.quoteCents }, {
        kind: 'buttons',
        body: `O preço mudou. Pagar na barbearia: *${formatBRL(booking.quoteCents)}*. Confirma a reserva com esse valor?`,
        buttons: [{ id: 'pay:on_site', title: 'Confirmar reserva' }, { id: 'menu:home', title: 'Voltar ao menu' }],
      });
    }
    if (booking?.needsName) {
      return transition(BotState.INFORMAR_NOME, context, { kind: 'text', body: 'Qual nome devo usar na sua reserva?' });
    }
    if (booking?.confirmed) {
      return transition(BotState.IDLE, empty, {
        kind: 'text',
        body: `Reserva confirmada para *${context.serviceName}* em *${context.selectedDate} às ${context.selectedSlotLabel}*. Pagamento na barbearia: *${formatBRL(booking.confirmed.totalNetCents)}*.`,
      });
    }
    if (booking?.slots) {
      if (booking.slots.length && context.selectedDate) {
        return transition(BotState.ESCOLHER_HORARIO, { ...context, slots: booking.slots }, {
          kind: 'text', body: 'Esse horário não está mais disponível. Escolha outro abaixo.',
        }, slotReply(context.selectedDate, booking.slots));
      }
      return transition(BotState.ESCOLHER_DATA, context, datesReply(now, catalog.timezone, 'Esse horário não está mais disponível. Escolha outra data.'));
    }
    return invalid(input, currentState === BotState.INFORMAR_NOME
      ? 'Digite o nome que deseja usar na reserva.'
      : 'Toque em “Confirmar reserva” ou “Voltar ao menu”.');
  }

  return transition(BotState.MENU_PRINCIPAL, empty, mainMenu(catalog.tenantName, contactName));
}
