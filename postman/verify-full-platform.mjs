import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import net from 'node:net';

const API = process.env.VERIFY_API_URL ?? 'http://localhost:3001/api/v1';
const WEB = process.env.VERIFY_WEB_URL ?? 'http://localhost:3000';
const REDIS_HOST = process.env.REDIS_HOST ?? '127.0.0.1';
const REDIS_PORT = Number(process.env.REDIS_PORT ?? 6379);

function redisCommand(cmd) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: REDIS_HOST, port: REDIS_PORT });
    let data = '';
    socket.setTimeout(3000);
    socket.on('connect', () => socket.write(`${cmd}\r\nQUIT\r\n`));
    socket.on('data', (chunk) => {
      data += chunk.toString('utf8');
    });
    socket.on('end', () => resolve(data));
    socket.on('error', reject);
    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error('Redis timeout'));
    });
  });
}

async function apiReq(method, path, { body, token, idempotent = false, cookie } = {}) {
  const headers = { Origin: WEB };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  if (idempotent) headers['Idempotency-Key'] = randomUUID();
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`${method} ${path} -> HTTP ${res.status}: ${text}`);
  }
  const setCookie = res.headers.get('set-cookie');
  return {
    status: res.status,
    headers: res.headers,
    setCookie,
    text,
    json: res.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : null,
  };
}

console.log('=== 1. INFRAESTRUTURA (REDIS, API HEALTH, CORS) ===');
const redisPong = await redisCommand('PING');
assert.ok(redisPong.includes('+PONG'), `Redis PING falhou: ${redisPong}`);
console.log(`✔ Redis (${REDIS_HOST}:${REDIS_PORT}): PONG`);

const health = await apiReq('GET', '/health');
assert.equal(health.status, 200);
assert.equal(health.headers.get('access-control-allow-origin'), WEB);
assert.equal(health.headers.get('access-control-allow-credentials'), 'true');
assert.ok(health.headers.get('x-correlation-id'));
console.log('✔ API Health + CORS + X-Correlation-Id OK');

console.log('\n=== 2. ONBOARDING MULTI-TENANT + REFRESH COOKIE + CONVITE RECEPÇÃO ===');
const suffix = randomUUID().slice(0, 8);
const slug = `teste-${suffix}`;
const ownerEmail = `almir-${suffix}@teste.local`;
const ownerPassword = 'SenhaForte@123';

const reg = await apiReq('POST', '/auth/register-tenant', {
  body: {
    tenantName: `Barbearia Teste ${suffix}`,
    slug,
    timezone: 'America/Maceio',
    ownerEmail,
    password: ownerPassword,
  },
});
const ownerToken = reg.json.data.accessToken;
assert.ok(reg.setCookie?.includes('refresh_token='), 'Refresh cookie HttpOnly ausente');
const refreshCookie = reg.setCookie.split(';')[0];

const refreshed = await apiReq('POST', '/auth/refresh', { cookie: refreshCookie });
assert.ok(refreshed.json.data.accessToken);
console.log(`✔ Tenant criado (${slug}) + Refresh Token rotation via cookie HttpOnly OK`);

const receptionEmail = `recepcao-${suffix}@teste.local`;
const invite = (await apiReq('POST', '/auth/invites', {
  token: ownerToken,
  body: { email: receptionEmail, role: 'reception', canRegisterPayments: true },
})).json.data;
const accepted = (await apiReq('POST', '/auth/invites/accept', {
  body: { inviteToken: invite.inviteToken, password: ownerPassword },
})).json.data;
const receptionToken = accepted.accessToken;
console.log('✔ Convite de Recepção criado e aceito OK');

console.log('\n=== 3. CONFIGURAÇÕES, CATÁLOGO, PROFISSIONAL, EXPEDIENTE E BLOQUEIO ===');
await apiReq('PUT', '/admin/profile', {
  token: ownerToken,
  body: {
    description: 'Barbearia clássica no Poço, Maceió. Corte, barba e cuidado sem pressa.',
    address: 'R. Cap. Marinho Falcão, 125 - Poço',
    city: 'Maceió',
    state: 'AL',
    postalCode: '57025-260',
  },
});
await apiReq('PUT', '/admin/settings', {
  token: ownerToken,
  body: {
    defaultPrepayDiscountPercent: 10,
    prepayDiscountPixPercent: 10,
    holdMinutes: 10,
    minNoticeMinutes: 30,
    maxAdvanceDays: 30,
    cancelDeadlineHours: 4,
    lateCancelPolicy: 'retain_full',
    requirePaymentToComplete: false,
  },
});
const service = (await apiReq('POST', '/admin/services', {
  token: ownerToken,
  body: { name: 'Corte Degradê', durationMin: 40, priceCents: 5000, category: 'cabelo' },
})).json.data;
const extraService = (await apiReq('POST', '/admin/services', {
  token: ownerToken,
  body: { name: 'Sobrancelha', durationMin: 15, priceCents: 1500, category: 'acabamento' },
})).json.data;
const pro = (await apiReq('POST', '/admin/professionals', {
  token: ownerToken,
  body: { name: 'Almir Barbeiro', bio: 'Especialista em navalha' },
})).json.data;
await apiReq('PUT', `/admin/professionals/${pro.id}/services`, {
  token: ownerToken,
  body: {
    services: [
      { serviceId: service.id, durationOverrideMin: null, priceOverrideCents: null },
      { serviceId: extraService.id, durationOverrideMin: null, priceOverrideCents: null },
    ],
  },
});
await apiReq('PUT', `/admin/professionals/${pro.id}/working-hours`, {
  token: ownerToken,
  body: {
    days: [1, 2, 3, 4, 5, 6].map((weekday) => ({
      weekday,
      startTime: '09:00',
      endTime: '19:00',
      breakStart: '12:00',
      breakEnd: '13:00',
    })),
  },
});
const futureDate = new Date(Date.now() + 3 * 86_400_000);
if (futureDate.getUTCDay() === 0) futureDate.setUTCDate(futureDate.getUTCDate() + 1);
const dateStr = futureDate.toISOString().slice(0, 10);

const timeOff = (await apiReq('POST', `/admin/professionals/${pro.id}/time-off`, {
  token: ownerToken,
  body: {
    startsAt: `${dateStr}T17:00:00.000Z`,
    endsAt: `${dateStr}T18:00:00.000Z`,
    reason: 'Pausa administrativa',
  },
})).json.data;
const timeOffs = (await apiReq(
  'GET',
  `/admin/professionals/${pro.id}/time-off?from=${dateStr}T00:00:00.000Z&to=${dateStr}T23:59:59.000Z`,
  { token: ownerToken },
)).json.data;
assert.equal(timeOffs.items.length, 1);
await apiReq('DELETE', `/admin/professionals/${pro.id}/time-off/${timeOff.id}`, { token: ownerToken });
console.log('✔ Perfil, Configurações, Catálogo, Expediente e Time-Off CRUD OK');

console.log('\n=== 4. POS MANUAL, CONTA NUBANK CRIPTOGRAFADA E QR PIX EMV ===');
const pos = (await apiReq('POST', '/admin/pos-terminals', {
  token: ownerToken,
  body: { name: 'Stone Balcão', acquirer: 'Stone' },
})).json.data;
await apiReq('PUT', `/admin/pos-terminals/${pos.id}/fee-rules`, {
  token: ownerToken,
  body: {
    rules: [
      { method: 'debit_card', installments: 1, feePercent: 1.99, fixedFeeCents: 0, settlementDays: 1 },
      { method: 'credit_card', installments: 1, feePercent: 3.49, fixedFeeCents: 0, settlementDays: 30 },
    ],
  },
});
const nubank = (await apiReq('POST', '/admin/external-bank-accounts', {
  token: ownerToken,
  body: {
    label: 'Nubank do Almir',
    bankName: 'Nubank',
    pixKeyType: 'email',
    pixKey: 'almir@barbearia.com.br',
    beneficiaryName: 'Almir Silva',
    beneficiaryCity: 'Maceio',
  },
})).json.data;
assert.equal(nubank.hasQrCode, true);
const nubankQr = (await apiReq('POST', `/admin/external-bank-accounts/${nubank.id}/pix-payload`, {
  token: receptionToken,
  body: { amountCents: 3500, reference: 'TESTE01' },
})).json.data;
assert.ok(nubankQr.qrCodeDataUrl.startsWith('data:image/png;base64,'));
assert.ok(nubankQr.brCode.includes('br.gov.bcb.pix'));
console.log('✔ POS + Taxas + Conta Nubank + QR Code PNG EMV oficial OK');

console.log('\n=== 5. VITRINE PÚBLICA, CACHE REDIS, RESERVA ONLINE PIX & ON_SITE ===');
const storefront = (await apiReq('GET', `/public/${slug}`)).json.data;
assert.equal(storefront.services.length, 2);
const availDays = (await apiReq(
  'GET',
  `/public/${slug}/availability/days?from=${dateStr}&to=${dateStr}&professionalId=${pro.id}&serviceIds=${service.id}`,
)).json.data;
assert.equal(availDays.days[0].hasSlots, true);
const avail = (await apiReq(
  'GET',
  `/public/${slug}/availability?date=${dateStr}&professionalId=${pro.id}&serviceIds=${service.id}`,
)).json.data;
assert.ok(avail.slots.length >= 2);

const onlineBooking = (await apiReq('POST', `/public/${slug}/bookings`, {
  idempotent: true,
  body: {
    professionalId: pro.id,
    serviceIds: [service.id],
    startsAt: avail.slots[0].startsAt,
    paymentMode: 'prepaid_full',
    paymentMethod: 'pix',
    customer: { name: 'Marcos Online', phoneE164: '+5582991112233', whatsappOptIn: true },
  },
})).json.data;
assert.equal(onlineBooking.status, 'hold');
assert.equal(onlineBooking.totalNetCents, 4500);
await apiReq('POST', '/webhooks/psp/mercadopago_sandbox', {
  body: {
    eventId: `evt_${randomUUID()}`,
    type: 'payment.paid',
    providerPaymentId: onlineBooking.payment.providerPaymentId,
    actualFeeCents: 45,
  },
});
const onlineStatus = (await apiReq('GET', `/public/${slug}/bookings/${onlineBooking.appointmentId}/status`, {
  token: onlineBooking.statusToken,
})).json.data;
assert.equal(onlineStatus.status, 'confirmed');
assert.equal(onlineStatus.financialStatus, 'paid');
console.log('✔ Vitrine + Reserva Online Pix (10% OFF = R$ 45,00) + Webhook -> Confirmed/Paid OK');

const availAfter = (await apiReq(
  'GET',
  `/public/${slug}/availability?date=${dateStr}&professionalId=${pro.id}&serviceIds=${service.id}`,
)).json.data;
assert.notEqual(availAfter.slots[0].startsAt, avail.slots[0].startsAt);

const onSiteBooking = (await apiReq('POST', `/public/${slug}/bookings`, {
  idempotent: true,
  body: {
    professionalId: pro.id,
    serviceIds: [service.id],
    startsAt: availAfter.slots[0].startsAt,
    paymentMode: 'on_site',
    customer: { name: 'João Presencial', phoneE164: '+5582994445566', whatsappOptIn: true },
  },
})).json.data;
assert.equal(onSiteBooking.status, 'confirmed');
assert.equal(onSiteBooking.totalNetCents, 5000);
console.log('✔ Cache Redis invalidado + Reserva On-Site criada (R$ 50,00) OK');

console.log('\n=== 6. CAIXA DIÁRIO + COMANDA (EXTRA + DESCONTO) + PDV MISTO + CONFERÊNCIA NUBANK CSV ===');
const cashOpen = (await apiReq('POST', '/admin/cash-sessions/open', {
  token: receptionToken,
  body: { openingFloatCents: 10000, notes: 'Turno teste completo' },
})).json.data;
await apiReq('POST', `/admin/cash-sessions/${cashOpen.session.id}/movements`, {
  token: receptionToken,
  body: { type: 'supply', amountCents: 5000, reason: 'Reforço de troco' },
});
await apiReq('POST', `/admin/cash-sessions/${cashOpen.session.id}/movements`, {
  token: receptionToken,
  body: { type: 'withdrawal', amountCents: 2000, reason: 'Compra de café e água' },
});

await apiReq('PATCH', `/admin/appointments/${onSiteBooking.appointmentId}`, {
  token: receptionToken,
  body: { status: 'in_progress' },
});
await apiReq('POST', `/admin/appointments/${onSiteBooking.appointmentId}/items`, {
  token: receptionToken,
  body: { serviceId: extraService.id },
});
await apiReq('POST', `/admin/appointments/${onSiteBooking.appointmentId}/manual-discount`, {
  token: ownerToken,
  body: { amountCents: 500, reason: 'Cortesia cliente teste' },
});
await apiReq('POST', `/admin/appointments/${onSiteBooking.appointmentId}/payments/manual`, {
  token: receptionToken,
  idempotent: true,
  body: { channel: 'cash_register', method: 'cash', grossCents: 2500, cashTenderedCents: 5000 },
});
const pixPending = (await apiReq('POST', `/admin/appointments/${onSiteBooking.appointmentId}/payments/manual`, {
  token: receptionToken,
  idempotent: true,
  body: { channel: 'manual_direct_pix', method: 'pix', grossCents: 3500, externalAccountId: nubank.id },
})).json.data;
assert.equal(pixPending.payment.reconciliationStatus, 'pending_review');
assert.equal(pixPending.financial.financialStatus, 'pending_review');
console.log('✔ Comanda Extra + Desconto + PDV Misto (Dinheiro R$ 25 + Pix Nubank R$ 35 pending_review) OK');

const today = new Date();
const dd = String(today.getDate()).padStart(2, '0');
const mm = String(today.getMonth() + 1).padStart(2, '0');
const yyyy = today.getFullYear();
const csvImport = (await apiReq('POST', '/admin/reconciliation/import-statement', {
  token: ownerToken,
  body: {
    content: `Data,Valor,Identificador,Descrição\n${dd}/${mm}/${yyyy},35.00,nu_e2e_1,"Transferência recebida pelo Pix - JOAO PRESENCIAL"`,
    format: 'auto',
  },
})).json.data;
assert.equal(csvImport.matched.length, 1);
assert.equal(csvImport.matched[0].confidence, 'high');

const batch = (await apiReq('POST', '/admin/reconciliation/batch-approve', {
  token: ownerToken,
  body: { paymentIds: [csvImport.matched[0].paymentId] },
})).json.data;
assert.equal(batch.approvedCount, 1);

const comandaQuitada = (await apiReq('GET', `/admin/appointments/${onSiteBooking.appointmentId}`, {
  token: ownerToken,
})).json.data;
assert.equal(comandaQuitada.financialStatus, 'paid');
await apiReq('PATCH', `/admin/appointments/${onSiteBooking.appointmentId}`, {
  token: ownerToken,
  body: { status: 'completed' },
});
console.log('✔ Extrato CSV Nubank (Alta confiança) -> Batch Approve -> Comanda PAID & COMPLETED OK');

const closedCash = (await apiReq('POST', `/admin/cash-sessions/${cashOpen.session.id}/close`, {
  token: ownerToken,
  body: { countedCashCents: 15500, notes: 'Caixa batendo centavo a centavo' },
})).json.data;
assert.equal(closedCash.expectedCashCents, 15500);
assert.equal(closedCash.cashDifferenceCents, 0);
console.log('✔ Fechamento do Caixa Diário (esperado R$ 155,00, diferença R$ 0,00, snapshot congelado) OK');

console.log('\n=== 7. CLIENTES, RELATÓRIOS (REDIS CACHE + CSV), ASSINATURA E WHATSAPP ===');
const customers = (await apiReq('GET', '/admin/customers', { token: ownerToken })).json.data;
assert.ok(customers.length >= 2);
const dashLive = (await apiReq('GET', '/admin/reports/dashboard?period=month', { token: ownerToken })).json.data;
const dashCached = (await apiReq('GET', '/admin/reports/dashboard?period=month', { token: ownerToken })).json.data;
assert.equal(dashLive.source, 'live');
assert.equal(dashCached.source, 'cache');
const csvReport = await apiReq('GET', '/admin/reports/export.csv?period=month', { token: ownerToken });
assert.ok(csvReport.text.includes('secao;chave;descricao'));
const billing = (await apiReq('GET', '/admin/billing/subscription', { token: ownerToken })).json.data;
assert.equal(billing.status, 'trial');
const waStatus = (await apiReq('GET', '/admin/whatsapp/status', { token: ownerToken })).json.data;
assert.equal(waStatus.configured, false);
console.log('✔ Clientes CRM + Dashboard (live -> Redis cache HIT) + CSV + Assinatura + WhatsApp OK');

console.log('\n=== 8. VERIFICAÇÃO DE CHAVES NO REDIS ===');
const redisKeys = await redisCommand('DBSIZE');
console.log('✔ Redis DBSIZE:', redisKeys.trim().replace(/\r?\n/g, ' '));

console.log('\n=== 9. VERIFICAÇÃO DAS ROTAS LIVE NO FRONTEND NEXT.JS (PORTA 3000) ===');
const routesToCheck = [
  [`/${slug}`, 200],
  ['/slug-que-nao-existe-999', 404],
  ['/admin/entrar', 200],
  ['/cadastro', 200],
  ['/esqueci-senha', 200],
  ['/admin/caixa', 200],
  ['/admin/conferencia', 200],
  ['/admin/configuracoes', 200],
  ['/admin/configuracoes/pagamentos', 200],
  ['/admin/clientes', 200],
  ['/admin/whatsapp', 200],
  ['/sitemap.xml', 200],
];
for (const [route, expectedStatus] of routesToCheck) {
  const res = await fetch(`${WEB}${route}`);
  assert.equal(res.status, expectedStatus, `Rota ${route} retornou ${res.status}, esperado ${expectedStatus}`);
}
console.log(`✔ Todas as ${routesToCheck.length} rotas do Frontend Next.js responderam conforme esperado!`);

console.log('\n=== CREDENCIAIS PRONTAS PARA TESTE MANUAL NO NAVEGADOR ===');
console.log(JSON.stringify({
  vitrineUrl: `${WEB}/${slug}`,
  painelLoginUrl: `${WEB}/admin/entrar`,
  tenantSlug: slug,
  ownerEmail,
  receptionEmail,
  password: ownerPassword,
}, null, 2));
