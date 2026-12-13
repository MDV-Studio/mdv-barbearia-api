import * as assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { BotHandoffStatus, BotState } from '../../src/modules/bot/domain/enums';
import type { BotTenantCatalogSnapshot } from '../../src/modules/bot/domain/interfaces';
import { runDeterministicBotStateMachine } from '../../src/modules/bot/domain/services/deterministic-bot-state-machine';

const serviceId = randomUUID();
const professionalId = randomUUID();

const sampleCatalog: BotTenantCatalogSnapshot = {
  tenantName: 'Barbearia MDV Maceió',
  tenantSlug: 'barbearia-mdv',
  timezone: 'America/Maceio',
  services: [
    {
      id: serviceId,
      name: 'Corte Degradê',
      durationMin: 45,
    },
  ],
  professionals: [
    {
      id: professionalId,
      name: 'Carlos',
      serviceIds: [serviceId],
    },
  ],
};

describe('DeterministicBotStateMachine (Spec 08)', () => {
  it('uses only offered slots and confirms only after the booking is persisted', () => {
    const now = new Date('2026-12-09T12:00:00.000Z');

    const step1 = runDeterministicBotStateMachine({
      currentState: BotState.IDLE,
      handoffStatus: BotHandoffStatus.BOT,
      context: { invalidAttempts: 0 },
      text: 'Oi',
      interactiveId: null,
      contactName: 'Lucas',
      catalog: sampleCatalog,
      now,
    });
    assert.equal(step1.nextState, BotState.MENU_PRINCIPAL);
    assert.equal(step1.replies[0].kind, 'buttons');

    const step2 = runDeterministicBotStateMachine({
      currentState: step1.nextState,
      handoffStatus: step1.handoffStatus,
      context: step1.context,
      text: null,
      interactiveId: 'menu:book',
      contactName: 'Lucas',
      catalog: sampleCatalog,
      now,
    });
    assert.equal(step2.nextState, BotState.ESCOLHER_SERVICO);
    assert.equal(step2.replies[0].kind, 'list');

    const step3 = runDeterministicBotStateMachine({
      currentState: step2.nextState,
      handoffStatus: step2.handoffStatus,
      context: step2.context,
      text: null,
      interactiveId: `svc:${serviceId}`,
      contactName: 'Lucas',
      catalog: sampleCatalog,
      now,
    });
    assert.equal(step3.nextState, BotState.ESCOLHER_PROFISSIONAL);

    const step4 = runDeterministicBotStateMachine({
      currentState: step3.nextState,
      handoffStatus: step3.handoffStatus,
      context: step3.context,
      text: null,
      interactiveId: `prof:${professionalId}`,
      contactName: 'Lucas',
      catalog: sampleCatalog,
      now,
    });
    assert.equal(step4.nextState, BotState.ESCOLHER_DATA);
    const slot = {
      id: 'slot:offered',
      professionalId,
      professionalName: 'Carlos',
      startsAt: '2026-12-10T18:00:00.000Z',
      label: '15:00',
    };

    const step5 = runDeterministicBotStateMachine({
      currentState: step4.nextState,
      handoffStatus: step4.handoffStatus,
      context: step4.context,
      text: null,
      interactiveId: 'date:2026-12-10',
      booking: { slots: [slot] },
      contactName: 'Lucas',
      catalog: sampleCatalog,
      now,
    });
    assert.equal(step5.nextState, BotState.ESCOLHER_HORARIO);

    const step6 = runDeterministicBotStateMachine({
      currentState: step5.nextState,
      handoffStatus: step5.handoffStatus,
      context: step5.context,
      text: null,
      interactiveId: slot.id,
      booking: { quoteCents: 5500 },
      contactName: 'Lucas',
      catalog: sampleCatalog,
      now,
    });
    assert.equal(step6.nextState, BotState.ESCOLHER_PAGAMENTO);
    assert.equal(step6.replies[0].kind, 'buttons');
    assert.equal(step6.replies[0].body.includes('55,00'), true);
    assert.ok(step6.replies[0].kind === 'buttons' &&
      step6.replies[0].buttons.every(({ id }) => id !== 'pay:pix_online'));

    const confirmation = {
      currentState: step6.nextState,
      handoffStatus: step6.handoffStatus,
      context: step6.context,
      text: null,
      interactiveId: 'pay:on_site',
      contactName: 'Lucas',
      catalog: sampleCatalog,
      now,
    };
    assert.equal(runDeterministicBotStateMachine(confirmation).nextState, BotState.ESCOLHER_PAGAMENTO);
    const step7 = runDeterministicBotStateMachine({
      ...confirmation, booking: { confirmed: { id: randomUUID(), customerId: randomUUID(), totalNetCents: 5500 } },
    });
    assert.equal(step7.nextState, BotState.IDLE);
    assert.match(step7.replies[0].body, /Reserva confirmada.*55,00/);
  });

  it('transitions to human handoff on keyword or after 3 invalid inputs and stays silent while in handoff', () => {
    const byKeyword = runDeterministicBotStateMachine({
      currentState: BotState.MENU_PRINCIPAL,
      handoffStatus: BotHandoffStatus.BOT,
      context: { invalidAttempts: 0 },
      text: 'atendente',
      interactiveId: null,
      contactName: 'Lucas',
      catalog: sampleCatalog,
    });
    assert.equal(byKeyword.nextState, BotState.HUMAN_HANDOFF);
    assert.equal(byKeyword.handoffStatus, BotHandoffStatus.HUMAN_HANDOFF);

    const whileInHandoff = runDeterministicBotStateMachine({
      currentState: byKeyword.nextState,
      handoffStatus: byKeyword.handoffStatus,
      context: byKeyword.context,
      text: 'Alô?',
      interactiveId: null,
      contactName: 'Lucas',
      catalog: sampleCatalog,
    });
    assert.equal(whileInHandoff.replies.length, 0);

    let state: BotState = BotState.ESCOLHER_SERVICO;
    let handoff: BotHandoffStatus = BotHandoffStatus.BOT;
    let ctx = { invalidAttempts: 0 };

    for (let i = 0; i < 3; i += 1) {
      const res = runDeterministicBotStateMachine({
        currentState: state,
        handoffStatus: handoff,
        context: ctx,
        text: 'texto aleatorio',
        interactiveId: null,
        contactName: 'Lucas',
        catalog: sampleCatalog,
      });
      state = res.nextState;
      handoff = res.handoffStatus;
      ctx = res.context;
    }

    assert.equal(state, BotState.HUMAN_HANDOFF);
    assert.equal(handoff, BotHandoffStatus.HUMAN_HANDOFF);
  });
});
