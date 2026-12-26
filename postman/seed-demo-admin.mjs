import { randomUUID } from 'node:crypto';

const API = process.env.SEED_API_URL ?? 'http://localhost:3001/api/v1';
const SLUG = 'demo-barber';
const OWNER_EMAIL = 'admin@demo.barber';
const RECEPTION_EMAIL = 'recepcao@demo.barber';
const BARBER1_EMAIL = 'rafael@demo.barber';
const BARBER2_EMAIL = 'thiago@demo.barber';
const PASSWORD = process.env.DEMO_PASSWORD ?? 'SenhaForte@123';

async function api(method, path, { body, token, idempotent = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (idempotent) headers['Idempotency-Key'] = randomUUID();
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const json = res.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : null;
  return { ok: res.ok, status: res.status, json, text };
}

function must(res, label) {
  if (!res.ok) {
    throw new Error(`${label} falhou (HTTP ${res.status}): ${res.text}`);
  }
  return res.json?.data ?? res.json;
}

function maceioDateStr(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Maceio',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function toBrDate(iso) {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Maceio',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return `${get('day')}/${get('month')}/${get('year')}`;
}

console.log(`=== SEED PERFIL ADMIN DEMO (${SLUG}) ===`);

let ownerToken;
const reg = await api('POST', '/auth/register-tenant', {
  body: {
    tenantName: 'Barbearia MDV Demo',
    slug: SLUG,
    timezone: 'America/Maceio',
    ownerEmail: OWNER_EMAIL,
    password: PASSWORD,
  },
});

if (reg.ok) {
  ownerToken = reg.json.data.accessToken;
  console.log('✔ Tenant demo-barber criado!');
} else if (reg.status === 409) {
  ownerToken = must(
    await api('POST', '/auth/login', {
      body: { tenantSlug: SLUG, email: OWNER_EMAIL, password: PASSWORD },
    }),
    'Login owner demo-barber',
  ).accessToken;
  console.log('✔ Tenant demo-barber já existe — sincronizando dados ausentes...');
} else {
  must(reg, 'Registro demo-barber');
}

// 1. Perfil público e regras
must(
  await api('PUT', '/admin/profile', {
    token: ownerToken,
    body: {
      description: 'Ambiente de demonstração completo: cortes clássicos, degradê, barba na navalha, PDV, Caixa e Nubank Pix.',
      address: 'Av. Ponta Verde, 450 - Ponta Verde',
      city: 'Maceió',
      state: 'AL',
      postalCode: '57035-000',
      whatsappNumber: '+5582998887766',
      instagramUrl: 'https://instagram.com/mdvbarbearia.demo',
    },
  }),
  'PUT /admin/profile',
);

must(
  await api('PUT', '/admin/settings', {
    token: ownerToken,
    body: {
      defaultPrepayDiscountPercent: 10,
      prepayDiscountPixPercent: 10,
      holdMinutes: 10,
      minNoticeMinutes: 0,
      maxAdvanceDays: 45,
      cancelDeadlineHours: 4,
      lateCancelPolicy: 'retain_full',
      requirePaymentToComplete: false,
    },
  }),
  'PUT /admin/settings',
);
console.log('✔ Perfil público e regras operacionais configurados');

// 2. Contas de equipe (Recepção + 2 Barbeiros) — idempotente
async function ensureStaffAccount(email, role, canRegisterPayments) {
  const loginRes = await api('POST', '/auth/login', {
    body: { tenantSlug: SLUG, email, password: PASSWORD },
  });
  if (loginRes.ok) return loginRes.json.data.accessToken;
  const inv = must(
    await api('POST', '/auth/invites', {
      token: ownerToken,
      body: { email, role, canRegisterPayments },
    }),
    `Invite ${email}`,
  );
  const acc = must(
    await api('POST', '/auth/invites/accept', {
      body: { inviteToken: inv.inviteToken, password: PASSWORD },
    }),
    `Accept ${email}`,
  );
  return acc.accessToken;
}

const receptionToken = await ensureStaffAccount(RECEPTION_EMAIL, 'reception', true);
await ensureStaffAccount(BARBER1_EMAIL, 'professional', true);
await ensureStaffAccount(BARBER2_EMAIL, 'professional', false);
console.log('✔ Contas de equipe prontas (Recepção + Rafael + Thiago)');

// 3. Serviços — idempotente
const existingServices = must(
  await api('GET', '/admin/services', { token: ownerToken }),
  'GET /admin/services',
).items;

const servicesInput = [
  { name: 'Corte Degradê', description: 'Acabamento na navalha e finalização', category: 'cabelo', durationMin: 40, priceCents: 5000, sortOrder: 1 },
  { name: 'Barba Completa na Navalha', description: 'Toalha quente, espuma e óleo hidratante', category: 'barba', durationMin: 30, priceCents: 4000, sortOrder: 2 },
  { name: 'Combo Corte + Barba', description: 'O pacote mais pedido da casa', category: 'cabelo', durationMin: 70, priceCents: 8000, sortOrder: 3 },
  { name: 'Pezinho e Contorno', description: 'Alinhamento rápido de nuca e costeletas', category: 'acabamento', durationMin: 15, priceCents: 2000, sortOrder: 4 },
  { name: 'Design de Sobrancelha', description: 'Pinça e navalha com acabamento natural', category: 'sobrancelha', durationMin: 20, priceCents: 2500, sortOrder: 5 },
  { name: 'Hidratação + Selagem', description: 'Tratamento capilar completo', category: 'cabelo', durationMin: 50, priceCents: 9500, sortOrder: 6 },
];

const services = [];
for (const s of servicesInput) {
  const found = existingServices.find((x) => x.name === s.name);
  if (found) {
    services.push(found);
  } else {
    services.push(must(await api('POST', '/admin/services', { token: ownerToken, body: s }), `Service ${s.name}`));
  }
}
console.log(`✔ ${services.length} serviços prontos`);

// 4. Profissionais + expediente — idempotente
const existingPros = must(
  await api('GET', '/admin/professionals', { token: ownerToken }),
  'GET /admin/professionals',
).items;

const prosInput = [
  { name: 'Almir Rocha', bio: 'Fundador · Especialista em degradê clássico e navalha' },
  { name: 'Rafael Costa', bio: 'Barba desenhada, toalha quente e corte na tesoura' },
  { name: 'Thiago Mendes', bio: 'Cortes modernos, nudred e acabamento de precisão' },
];

const pros = [];
for (const p of prosInput) {
  let pro = existingPros.find((x) => x.name === p.name);
  if (!pro) {
    pro = must(await api('POST', '/admin/professionals', { token: ownerToken, body: p }), `Pro ${p.name}`);
  }
  pros.push(pro);
  must(
    await api('PUT', `/admin/professionals/${pro.id}/services`, {
      token: ownerToken,
      body: {
        services: services.map((s) => ({
          serviceId: s.id,
          durationOverrideMin: null,
          priceOverrideCents: null,
        })),
      },
    }),
    `Pro services ${p.name}`,
  );
  must(
    await api('PUT', `/admin/professionals/${pro.id}/working-hours`, {
      token: ownerToken,
      body: {
        days: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
          weekday,
          startTime: '08:00',
          endTime: '21:00',
          breakStart: '12:00',
          breakEnd: '13:00',
        })),
      },
    }),
    `Working hours ${p.name}`,
  );
}
console.log(`✔ ${pros.length} profissionais prontos`);

// 5. Maquinetas + Contas Pix — idempotente
const existingTerminals = must(
  await api('GET', '/admin/pos-terminals?includeInactive=true', { token: ownerToken }),
  'GET pos-terminals',
).items;

let stone = existingTerminals.find((t) => t.name === 'Stone Balcão');
if (!stone) {
  stone = must(
    await api('POST', '/admin/pos-terminals', {
      token: ownerToken,
      body: { name: 'Stone Balcão', acquirer: 'Stone', serialNumber: 'STN-88241' },
    }),
    'POS Stone',
  );
  must(
    await api('PUT', `/admin/pos-terminals/${stone.id}/fee-rules`, {
      token: ownerToken,
      body: {
        rules: [
          { method: 'debit_card', installments: 1, feePercent: 1.99, fixedFeeCents: 0, settlementDays: 1 },
          { method: 'credit_card', installments: 1, feePercent: 3.49, fixedFeeCents: 0, settlementDays: 30 },
          { method: 'credit_card', installments: 2, feePercent: 4.89, fixedFeeCents: 0, settlementDays: 30 },
          { method: 'credit_card', installments: 3, feePercent: 5.99, fixedFeeCents: 0, settlementDays: 30 },
          { method: 'pix', installments: 1, feePercent: 0.75, fixedFeeCents: 0, settlementDays: 0 },
        ],
      },
    }),
    'Stone fee rules',
  );
}

let ton = existingTerminals.find((t) => t.name === 'Ton Reserva');
if (!ton) {
  ton = must(
    await api('POST', '/admin/pos-terminals', {
      token: ownerToken,
      body: { name: 'Ton Reserva', acquirer: 'Ton', serialNumber: 'TON-44109' },
    }),
    'POS Ton',
  );
  must(
    await api('PUT', `/admin/pos-terminals/${ton.id}/fee-rules`, {
      token: ownerToken,
      body: {
        rules: [
          { method: 'debit_card', installments: 1, feePercent: 1.48, fixedFeeCents: 0, settlementDays: 1 },
          { method: 'credit_card', installments: 1, feePercent: 3.15, fixedFeeCents: 0, settlementDays: 1 },
        ],
      },
    }),
    'Ton fee rules',
  );
}

const existingAccounts = must(
  await api('GET', '/admin/external-bank-accounts?includeInactive=true', { token: ownerToken }),
  'GET external accounts',
).items;

let nubank = existingAccounts.find((a) => a.label === 'Nubank do Almir');
if (!nubank) {
  nubank = must(
    await api('POST', '/admin/external-bank-accounts', {
      token: ownerToken,
      body: {
        label: 'Nubank do Almir',
        bankName: 'Nubank',
        pixKeyType: 'email',
        pixKey: 'pix@demo.barber',
        beneficiaryName: 'Barbearia MDV Demo',
        beneficiaryCity: 'Maceio',
      },
    }),
    'Account Nubank',
  );
}

let inter = existingAccounts.find((a) => a.label === 'Inter PJ');
if (!inter) {
  inter = must(
    await api('POST', '/admin/external-bank-accounts', {
      token: ownerToken,
      body: {
        label: 'Inter PJ',
        bankName: 'Inter',
        pixKeyType: 'cnpj',
        pixKey: '12345678000199',
        beneficiaryName: 'Barbearia MDV Demo',
        beneficiaryCity: 'Maceio',
      },
    }),
    'Account Inter',
  );
}
console.log('✔ Maquinetas e contas externas Pix prontas');

// 6. Caixa Diário aberto — idempotente
const currentCash = must(
  await api('GET', '/admin/cash-sessions/current', { token: ownerToken }),
  'GET cash current',
);
if (!currentCash.session) {
  const cashSession = must(
    await api('POST', '/admin/cash-sessions/open', {
      token: receptionToken,
      body: { openingFloatCents: 15000, notes: 'Abertura turno demo — gaveta conferida' },
    }),
    'Open cash session',
  ).session;

  must(
    await api('POST', `/admin/cash-sessions/${cashSession.id}/movements`, {
      token: receptionToken,
      body: { type: 'supply', amountCents: 5000, reason: 'Reforço de troco em cédulas de R$ 5 e R$ 10' },
    }),
    'Cash supply',
  );

  must(
    await api('POST', `/admin/cash-sessions/${cashSession.id}/movements`, {
      token: receptionToken,
      body: { type: 'withdrawal', amountCents: 3000, reason: 'Compra de lâminas, café e água mineral' },
    }),
    'Cash withdrawal',
  );
}
console.log('✔ Caixa diário aberto e movimentado');

// 7. Verifica se já existem pagamentos pendentes para não duplicar agendamentos
const pendingCheck = must(
  await api('GET', '/admin/reconciliation/pending', { token: ownerToken }),
  'GET pending reconciliation',
).items;

const pendingPixSamples = [];

if (pendingCheck.length === 0) {
  async function pickFreeSlot(proId, serviceIds) {
    const svcParam = serviceIds.join(',');
    for (let offset = 0; offset <= 7; offset += 1) {
      const day = maceioDateStr(offset);
      const res = await api(
        'GET',
        `/public/${SLUG}/availability?date=${day}&professionalId=${proId}&serviceIds=${svcParam}`,
      );
      if (!res.ok) continue;
      const slots = res.json?.data?.slots ?? [];
      if (slots.length > 0) return slots[0].startsAt;
    }
    return null;
  }

  const [svcCorte, svcBarba, svcCombo, svcPezinho, svcSobrancelha, svcSelagem] = services;
  const [proAlmir, proRafael, proThiago] = pros;

  async function bookAdmin({ proId, serviceIds, customer }) {
    const startsAt = await pickFreeSlot(proId, serviceIds);
    if (!startsAt) return null;
    return must(
      await api('POST', '/admin/appointments', {
        token: receptionToken,
        idempotent: true,
        body: {
          source: 'manual',
          professionalId: proId,
          serviceIds,
          startsAt,
          customer,
        },
      }),
      `Book ${customer.name}`,
    );
  }

  // A) 3 atendimentos CONCLUÍDOS e PAGOS (Dinheiro, Stone Débito, Stone Crédito 2x)
  const b1 = await bookAdmin({
    proId: proAlmir.id,
    serviceIds: [svcCombo.id],
    customer: { name: 'Lucas Ferreira', phoneE164: '+5582991011122', whatsappOptIn: true },
  });
  if (b1) {
    must(await api('PATCH', `/admin/appointments/${b1.id}`, { token: receptionToken, body: { status: 'in_progress' } }), 'b1 in_progress');
    must(
      await api('POST', `/admin/appointments/${b1.id}/payments/manual`, {
        token: receptionToken,
        idempotent: true,
        body: { channel: 'cash_register', method: 'cash', grossCents: 8000, cashTenderedCents: 10000 },
      }),
      'b1 cash pay',
    );
    must(await api('PATCH', `/admin/appointments/${b1.id}`, { token: ownerToken, body: { status: 'completed' } }), 'b1 completed');
  }

  const b2 = await bookAdmin({
    proId: proRafael.id,
    serviceIds: [svcCorte.id],
    customer: { name: 'Bruno Santana', phoneE164: '+5582992022233', whatsappOptIn: true },
  });
  if (b2) {
    must(await api('PATCH', `/admin/appointments/${b2.id}`, { token: receptionToken, body: { status: 'in_progress' } }), 'b2 in_progress');
    must(
      await api('POST', `/admin/appointments/${b2.id}/payments/manual`, {
        token: receptionToken,
        idempotent: true,
        body: { channel: 'pos_manual', method: 'debit_card', grossCents: 5000, posTerminalId: stone.id, nsuAuthCode: 'STN482910' },
      }),
      'b2 pos debit',
    );
    must(await api('PATCH', `/admin/appointments/${b2.id}`, { token: ownerToken, body: { status: 'completed' } }), 'b2 completed');
  }

  const b3 = await bookAdmin({
    proId: proThiago.id,
    serviceIds: [svcSelagem.id],
    customer: { name: 'Eduardo Lima', phoneE164: '+5582993033344', whatsappOptIn: true },
  });
  if (b3) {
    must(await api('PATCH', `/admin/appointments/${b3.id}`, { token: receptionToken, body: { status: 'in_progress' } }), 'b3 in_progress');
    must(
      await api('POST', `/admin/appointments/${b3.id}/payments/manual`, {
        token: receptionToken,
        idempotent: true,
        body: { channel: 'pos_manual', method: 'credit_card', installments: 2, grossCents: 9500, posTerminalId: stone.id, nsuAuthCode: 'STN994120' },
      }),
      'b3 pos credit 2x',
    );
    must(await api('PATCH', `/admin/appointments/${b3.id}`, { token: ownerToken, body: { status: 'completed' } }), 'b3 completed');
  }

  // B) 1 atendimento EM ANDAMENTO com serviço extra + pagamento parcial
  const b4 = await bookAdmin({
    proId: proAlmir.id,
    serviceIds: [svcCorte.id],
    customer: { name: 'Matheus Oliveira', phoneE164: '+5582994044455', whatsappOptIn: true },
  });
  if (b4) {
    must(await api('PATCH', `/admin/appointments/${b4.id}`, { token: receptionToken, body: { status: 'in_progress' } }), 'b4 in_progress');
    must(await api('POST', `/admin/appointments/${b4.id}/items`, { token: receptionToken, body: { serviceId: svcSobrancelha.id } }), 'b4 extra');
    must(
      await api('POST', `/admin/appointments/${b4.id}/payments/manual`, {
        token: receptionToken,
        idempotent: true,
        body: { channel: 'cash_register', method: 'cash', grossCents: 3000, cashTenderedCents: 5000 },
      }),
      'b4 partial cash',
    );
  }

  // C) 3 Pix avulsos lançados pela Recepção -> pending_review em /admin/conferencia!
  const pixQueueConfigs = [
    { proId: proAlmir.id, serviceId: svcCorte.id, amountCents: 5000, customer: { name: 'Gabriel Rocha', phoneE164: '+5582995055566', whatsappOptIn: true }, accountId: nubank.id },
    { proId: proRafael.id, serviceId: svcBarba.id, amountCents: 4000, customer: { name: 'Diego Cavalcante', phoneE164: '+5582996066677', whatsappOptIn: true }, accountId: nubank.id },
    { proId: proThiago.id, serviceId: svcCombo.id, amountCents: 8000, customer: { name: 'Rafael Nogueira', phoneE164: '+5582997077788', whatsappOptIn: false }, accountId: inter.id },
  ];

  for (const item of pixQueueConfigs) {
    const booked = await bookAdmin({
      proId: item.proId,
      serviceIds: [item.serviceId],
      customer: item.customer,
    });
    if (!booked) continue;
    must(await api('PATCH', `/admin/appointments/${booked.id}`, { token: receptionToken, body: { status: 'in_progress' } }), 'pix in_progress');
    must(
      await api('POST', `/admin/appointments/${booked.id}/payments/manual`, {
        token: receptionToken,
        idempotent: true,
        body: {
          channel: 'manual_direct_pix',
          method: 'pix',
          grossCents: item.amountCents,
          externalAccountId: item.accountId,
        },
      }),
      `pix pending ${item.customer.name}`,
    );
    pendingPixSamples.push({
      dateBr: toBrDate(new Date().toISOString()),
      amountReais: (item.amountCents / 100).toFixed(2),
      name: item.customer.name.toUpperCase(),
    });
  }

  // D) 2 agendamentos CONFIRMADOS futuros (1 pago online Pix Sandbox com 10% OFF, 1 presencial)
  const onlineSlot = await pickFreeSlot(proRafael.id, [svcCombo.id]);
  if (onlineSlot) {
    const online = must(
      await api('POST', `/public/${SLUG}/bookings`, {
        idempotent: true,
        body: {
          professionalId: proRafael.id,
          serviceIds: [svcCombo.id],
          startsAt: onlineSlot,
          paymentMode: 'prepaid_full',
          paymentMethod: 'pix',
          customer: { name: 'Henrique Almeida', phoneE164: '+5582998088899', whatsappOptIn: true },
        },
      }),
      'Online prepaid booking',
    );
    must(
      await api('POST', '/webhooks/psp/mercadopago_sandbox', {
        body: {
          eventId: `evt_demo_${randomUUID()}`,
          type: 'payment.paid',
          providerPaymentId: online.payment.providerPaymentId,
          actualFeeCents: 72,
        },
      }),
      'Webhook online paid',
    );
  }

  await bookAdmin({
    proId: proThiago.id,
    serviceIds: [svcPezinho.id, svcBarba.id],
    customer: { name: 'Pedro Henrique', phoneE164: '+5582999099900', whatsappOptIn: true },
  });

  // E) 1 Bloqueio de agenda (time-off) para amanhã
  const tomorrow = maceioDateStr(1);
  await api('POST', `/admin/professionals/${proAlmir.id}/time-off`, {
    token: ownerToken,
    body: {
      startsAt: `${tomorrow}T15:00:00.000Z`,
      endsAt: `${tomorrow}T16:00:00.000Z`,
      reason: 'Reunião com fornecedores',
    },
  });

  // F) Atualizar relatórios financeiros
  await api('POST', '/admin/reports/refresh', { token: ownerToken });
  console.log('✔ Agendamentos, vendas, Pix pendentes, time-off e relatórios financeiros populados!');
} else {
  for (const item of pendingCheck) {
    pendingPixSamples.push({
      dateBr: toBrDate(item.payment.paidAt ?? new Date().toISOString()),
      amountReais: (item.payment.grossCents / 100).toFixed(2),
      name: (item.customerName ?? 'CLIENTE').toUpperCase(),
    });
  }
  console.log(`✔ ${pendingCheck.length} Pix pendentes já presentes na fila.`);
}

console.log('\n=== RESUMO DE ACESSO (PERFIL DEMO) ===');
console.log(`Vitrine:      http://localhost:3000/${SLUG}`);
console.log(`Painel Login: http://localhost:3000/admin/entrar`);
console.log(`Barbearia:    ${SLUG}`);
console.log(`Dono (Admin): ${OWNER_EMAIL}  |  Senha: ${PASSWORD}`);
console.log(`Recepção:     ${RECEPTION_EMAIL}  |  Senha: ${PASSWORD}`);
console.log(`Barbeiro 1:   ${BARBER1_EMAIL}  |  Senha: ${PASSWORD}`);
console.log(`Barbeiro 2:   ${BARBER2_EMAIL}  |  Senha: ${PASSWORD}`);

console.log('\n=== CSV NUBANK PRONTO PARA TESTAR EM /admin/conferencia ===');
console.log('Data,Valor,Identificador,Descrição');
pendingPixSamples.forEach((p, idx) => {
  console.log(`${p.dateBr},${p.amountReais},nu_demo_00${idx + 1},"Transferência recebida pelo Pix - ${p.name}"`);
});
