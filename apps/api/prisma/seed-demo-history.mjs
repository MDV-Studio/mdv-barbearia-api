import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import net from 'node:net';
import { PrismaClient } from '@prisma/client';

// Carrega .env da raiz do mdv-barbearia-api caso DATABASE_URL não esteja no ambiente
if (!process.env.DATABASE_URL) {
  const envPath = resolve(import.meta.dirname, '..', '..', '..', '.env');
  const raw = readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    const val = m[2].replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

const SLUG = process.env.DEMO_SLUG ?? 'demo-barber';
const API = process.env.SEED_API_URL ?? 'http://localhost:3001/api/v1';
const OWNER_EMAIL = 'admin@demo.barber';
const PASSWORD = process.env.DEMO_PASSWORD ?? 'SenhaForte@123';
const REDIS_HOST = process.env.REDIS_HOST ?? '127.0.0.1';
const REDIS_PORT = Number(process.env.REDIS_PORT ?? 6379);

const prisma = new PrismaClient();

function flushRedisMetrics() {
  return new Promise((resolvePromise) => {
    const socket = net.createConnection({ host: REDIS_HOST, port: REDIS_PORT });
    socket.setTimeout(2500);
    socket.on('connect', () => {
      socket.write('FLUSHDB\r\nQUIT\r\n');
    });
    socket.on('data', () => {});
    socket.on('end', () => resolvePromise(true));
    socket.on('close', () => resolvePromise(true));
    socket.on('error', () => resolvePromise(false));
    socket.on('timeout', () => {
      socket.destroy();
      resolvePromise(false);
    });
  });
}

// Gerador determinístico para gráficos bonitos e reproduzíveis
let seed = 20261225;
function nextRand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
function pick(arr) {
  return arr[Math.floor(nextRand() * arr.length)];
}

function maceioIso(year, month, day, hour, minute = 0) {
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const mi = String(minute).padStart(2, '0');
  return new Date(`${year}-${mm}-${dd}T${hh}:${mi}:00-03:00`);
}

async function main() {
  console.log(`=== SEED HISTÓRICO COMPLETO NO BACKEND (${SLUG}) ===`);

  const tenant = await prisma.tenant.findUnique({
    where: { slug: SLUG },
    include: {
      services: { where: { active: true }, orderBy: { sortOrder: 'asc' } },
      professionals: { where: { active: true }, orderBy: { sortOrder: 'asc' } },
      posTerminals: { where: { active: true } },
      externalBankAccounts: { where: { active: true } },
      users: true,
    },
  });

  if (!tenant) {
    throw new Error(`Tenant "${SLUG}" não encontrado. Rode postman/seed-demo-admin.mjs primeiro.`);
  }

  const owner = tenant.users.find((u) => u.role === 'owner');
  const stone = tenant.posTerminals.find((t) => t.acquirer.toLowerCase().includes('stone')) ?? tenant.posTerminals[0] ?? null;
  const nubank = tenant.externalBankAccounts.find((a) => a.bankName.toLowerCase().includes('nubank')) ?? tenant.externalBankAccounts[0] ?? null;

  if (tenant.services.length === 0 || tenant.professionals.length === 0) {
    throw new Error('Serviços ou profissionais não encontrados no tenant demo.');
  }

  // Checa idempotência: se já tem >= 45 concluídos neste ano, não duplica
  const now = new Date();
  const localParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Maceio',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const currentYear = Number(localParts.find((p) => p.type === 'year')?.value ?? 2026);
  const currentMonth = Number(localParts.find((p) => p.type === 'month')?.value ?? 12);
  const currentDay = Number(localParts.find((p) => p.type === 'day')?.value ?? 25);

  const existingCompleted = await prisma.appointment.count({
    where: {
      tenantId: tenant.id,
      status: 'completed',
      startsAt: { gte: maceioIso(currentYear, 1, 1, 0, 0) },
    },
  });

  if (existingCompleted >= 45) {
    console.log(`✔ Histórico já populado (${existingCompleted} atendimentos concluídos em ${currentYear}).`);
    await flushRedisMetrics();
    await verifyLiveDashboards();
    return;
  }

  // 1. Garante 14 clientes recorrentes realistas
  const demoCustomersData = [
    { name: 'Carlos Eduardo', phoneE164: '+5582988010001', email: 'carlos.edu@email.com', notes: 'Prefere degradê navalhado baixo', whatsappOptIn: true },
    { name: 'Felipe Vasconcelos', phoneE164: '+5582988010002', email: 'felipe.vasc@email.com', notes: 'Cliente semanal às sextas', whatsappOptIn: true },
    { name: 'Rodrigo Barros', phoneE164: '+5582988010003', email: 'rodrigo.barros@email.com', notes: 'Barba com toalha quente', whatsappOptIn: true },
    { name: 'André Lins', phoneE164: '+5582988010004', email: 'andre.lins@email.com', notes: 'Gosta de pagar antecipado no Pix', whatsappOptIn: true },
    { name: 'Thiago Cavalcanti', phoneE164: '+5582988010005', email: 'thiago.cav@email.com', notes: null, whatsappOptIn: true },
    { name: 'Vinícius Moura', phoneE164: '+5582988010006', email: 'vinicius.m@email.com', notes: 'Alergia a álcool pós-barba', whatsappOptIn: true },
    { name: 'Gustavo Tenório', phoneE164: '+5582988010007', email: null, notes: 'Sempre pede sobrancelha extra', whatsappOptIn: false },
    { name: 'Leonardo Peixoto', phoneE164: '+5582988010008', email: 'leo.peixoto@email.com', notes: null, whatsappOptIn: true },
    { name: 'Marcelo Medeiros', phoneE164: '+5582988010009', email: 'marcelo.med@email.com', notes: 'Corte social na tesoura', whatsappOptIn: true },
    { name: 'Caio Albuquerque', phoneE164: '+5582988010010', email: 'caio.alb@email.com', notes: 'Indicação de amigo', whatsappOptIn: true },
    { name: 'Renan Gouveia', phoneE164: '+5582988010011', email: 'renan.g@email.com', notes: null, whatsappOptIn: false },
    { name: 'Danilo Soares', phoneE164: '+5582988010012', email: 'danilo.soares@email.com', notes: 'Combo corte + barba a cada 15 dias', whatsappOptIn: true },
  ];

  const customers = [];
  for (const c of demoCustomersData) {
    const saved = await prisma.customer.upsert({
      where: { tenantId_phoneE164: { tenantId: tenant.id, phoneE164: c.phoneE164 } },
      update: { name: c.name, email: c.email, notes: c.notes, whatsappOptIn: c.whatsappOptIn },
      create: {
        tenantId: tenant.id,
        name: c.name,
        phoneE164: c.phoneE164,
        email: c.email,
        notes: c.notes,
        whatsappOptIn: c.whatsappOptIn,
        optInAt: c.whatsappOptIn ? new Date() : null,
        optInSource: c.whatsappOptIn ? 'web_checkout' : null,
      },
    });
    customers.push(saved);
  }

  const servicesByWeight = [
    tenant.services[0], // Corte Degradê (muito frequente)
    tenant.services[0],
    tenant.services[0],
    tenant.services[2] ?? tenant.services[0], // Combo Corte + Barba (muito frequente)
    tenant.services[2] ?? tenant.services[0],
    tenant.services[1] ?? tenant.services[0], // Barba Completa
    tenant.services[1] ?? tenant.services[0],
    tenant.services[3] ?? tenant.services[0], // Pezinho
    tenant.services[4] ?? tenant.services[0], // Sobrancelha
    tenant.services[5] ?? tenant.services[0], // Hidratação + Selagem
  ];

  const extraCandidate = tenant.services[4] ?? tenant.services[3] ?? null;

  async function createHistoricalSale({ startsAt, pro, customer, primarySvc, includeExtra }) {
    const items = [primarySvc];
    if (includeExtra && extraCandidate && extraCandidate.id !== primarySvc.id) {
      items.push(extraCandidate);
    }

    const totalDuration = items.reduce((s, x) => s + x.durationMin, 0);
    const endsAt = new Date(startsAt.getTime() + totalDuration * 60_000);

    // Escolhe canal/método realista
    const roll = nextRand();
    let paymentMode = 'on_site';
    let channel = 'cash_register';
    let method = 'cash';
    let installments = 1;
    let discountPct = 0;
    let feeRate = 0;
    let feeSource = 'none';
    let reconciliationStatus = 'auto_reconciled';
    let posTerminalId = null;
    let externalAccountId = null;
    let source = 'web';

    if (roll < 0.28) {
      // Online Pix antecipado (10% OFF)
      paymentMode = 'prepaid_full';
      channel = 'online_psp';
      method = 'pix';
      discountPct = 10;
      feeRate = 0.0099;
      feeSource = 'provider_actual';
      reconciliationStatus = 'auto_reconciled';
      source = 'web';
    } else if (roll < 0.56) {
      // Maquineta Débito
      channel = 'pos_manual';
      method = 'debit_card';
      feeRate = 0.0199;
      feeSource = 'estimated_profile';
      reconciliationStatus = 'auto_reconciled';
      posTerminalId = stone?.id ?? null;
      source = roll < 0.42 ? 'web' : 'walk_in';
    } else if (roll < 0.76) {
      // Maquineta Crédito 1x ou 2x
      channel = 'pos_manual';
      method = 'credit_card';
      installments = roll < 0.68 ? 1 : 2;
      feeRate = installments === 1 ? 0.0349 : 0.0489;
      feeSource = 'estimated_profile';
      reconciliationStatus = 'auto_reconciled';
      posTerminalId = stone?.id ?? null;
      source = 'web';
    } else if (roll < 0.9) {
      // Pix Nubank já conferido
      channel = 'manual_direct_pix';
      method = 'pix';
      reconciliationStatus = 'reconciled';
      externalAccountId = nubank?.id ?? null;
      source = 'manual';
    } else {
      // Dinheiro no caixa
      channel = 'cash_register';
      method = 'cash';
      reconciliationStatus = 'auto_reconciled';
      source = 'walk_in';
    }

    const itemRows = items.map((svc, idx) => {
      const isExtra = idx > 0;
      const itemDiscount = !isExtra && discountPct > 0 ? Math.floor((svc.priceCents * discountPct) / 100) : 0;
      const net = svc.priceCents - itemDiscount;
      return {
        tenantId: tenant.id,
        serviceId: svc.id,
        serviceName: svc.name,
        durationMin: svc.durationMin,
        isExtra,
        priceGrossCents: svc.priceCents,
        priceAfterPromoCents: svc.priceCents,
        discountCents: itemDiscount,
        discountPercent: isExtra ? 0 : discountPct,
        priceNetCents: net,
        discountSkippedReason: isExtra ? 'MODO_NAO_ELEGIVEL' : discountPct === 0 ? 'SEM_DESCONTO' : null,
      };
    });

    const totalGrossCents = itemRows.reduce((s, r) => s + r.priceGrossCents, 0);
    const totalDiscountCents = itemRows.reduce((s, r) => s + r.discountCents, 0);
    const totalNetCents = itemRows.reduce((s, r) => s + r.priceNetCents, 0);
    const pspFeeCents = Math.round(totalNetCents * feeRate);
    const netCents = Math.max(0, totalNetCents - pspFeeCents);
    const paidAt = new Date(endsAt.getTime() - 2 * 60_000);

    await prisma.appointment.create({
      data: {
        tenantId: tenant.id,
        customerId: customer.id,
        professionalId: pro.id,
        startsAt,
        endsAt,
        status: 'completed',
        financialStatus: 'paid',
        source,
        paymentMode,
        totalGrossCents,
        totalDiscountCents,
        manualDiscountCents: 0,
        totalNetCents,
        paidTotalCents: totalNetCents,
        createdAt: new Date(startsAt.getTime() - 24 * 3600_000),
        items: { create: itemRows },
        payments: {
          create: {
            tenantId: tenant.id,
            idempotencyKey: randomUUID(),
            method,
            channel,
            status: 'paid',
            reconciliationStatus,
            installments,
            grossCents: totalNetCents,
            pspFeeCents,
            feeSource,
            platformFeeCents: 0,
            netCents,
            cashTenderedCents: method === 'cash' ? totalNetCents : null,
            cashChangeCents: method === 'cash' ? 0 : null,
            posTerminalId,
            externalAccountId,
            recordedByUserId: owner?.id ?? null,
            reconciledByUserId: reconciliationStatus === 'reconciled' ? owner?.id ?? null : null,
            reconciledAt: reconciliationStatus === 'reconciled' ? paidAt : null,
            paidAt,
            createdAt: paidAt,
          },
        },
      },
    });
  }

  let createdCount = 0;

  // 2. Meses anteriores do ano atual (Jan..Mês-1): crescimento realista mês a mês
  for (let month = 1; month < currentMonth; month += 1) {
    const monthlyVolume = 8 + Math.floor((month / 11) * 7); // 8 a 15 atendimentos por mês
    for (let i = 0; i < monthlyVolume; i += 1) {
      const day = Math.min(28, 2 + Math.floor((i / monthlyVolume) * 25));
      const hour = 9 + ((i * 2) % 9);
      const pro = tenant.professionals[i % tenant.professionals.length];
      const customer = customers[(month * 3 + i) % customers.length];
      const primarySvc = pick(servicesByWeight);
      await createHistoricalSale({
        startsAt: maceioIso(currentYear, month, day, hour, (i % 2) * 30),
        pro,
        customer,
        primarySvc,
        includeExtra: nextRand() < 0.22,
      });
      createdCount += 1;
    }
  }

  // 3. Mês atual (dia 1 até ontem): dias variados com picos na sexta/sábado!
  for (let day = 1; day < currentDay; day += 1) {
    const dow = maceioIso(currentYear, currentMonth, day, 12).getDay();
    if (dow === 0) continue; // domingo folga
    const isPeak = dow === 5 || dow === 6; // sexta e sábado bombam
    const countForDay = isPeak ? 4 + Math.floor(nextRand() * 3) : 2 + Math.floor(nextRand() * 2);
    const hours = [9, 10, 11, 14, 15, 16, 17, 18];
    for (let i = 0; i < countForDay; i += 1) {
      const pro = tenant.professionals[(day + i) % tenant.professionals.length];
      const customer = customers[(day * 5 + i) % customers.length];
      const primarySvc = pick(servicesByWeight);
      await createHistoricalSale({
        startsAt: maceioIso(currentYear, currentMonth, day, hours[i % hours.length], (i % 2) * 20),
        pro,
        customer,
        primarySvc,
        includeExtra: nextRand() < 0.25,
      });
      createdCount += 1;
    }
  }

  // 4. Hoje (horários já passados no dia atual): popula gráfico de "Dia" por hora + Agenda!
  const todayHours = [
    { hour: 8, minute: 30, proIdx: 0 },
    { hour: 9, minute: 30, proIdx: 1 },
    { hour: 10, minute: 15, proIdx: 2 },
    { hour: 11, minute: 0, proIdx: 0 },
    { hour: 14, minute: 0, proIdx: 1 },
    { hour: 15, minute: 30, proIdx: 2 },
    { hour: 16, minute: 30, proIdx: 0 },
  ];
  for (let i = 0; i < todayHours.length; i += 1) {
    const slot = todayHours[i];
    const pro = tenant.professionals[slot.proIdx % tenant.professionals.length];
    const customer = customers[(i * 2) % customers.length];
    const primarySvc = pick(servicesByWeight);
    await createHistoricalSale({
      startsAt: maceioIso(currentYear, currentMonth, currentDay, slot.hour, slot.minute),
      pro,
      customer,
      primarySvc,
      includeExtra: i % 3 === 0,
    });
    createdCount += 1;
  }

  console.log(`✔ ${createdCount} atendimentos históricos concluídos + pagos inseridos no PostgreSQL!`);

  // 5. Limpa cache do Redis e aciona refresh dos relatórios na API
  const flushed = await flushRedisMetrics();
  console.log(flushed ? '✔ Cache Redis invalidado' : '⚠ Redis não respondeu ao FLUSHDB (seguindo via API)');
  await verifyLiveDashboards();
}

async function verifyLiveDashboards() {
  try {
    const loginRes = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantSlug: SLUG, email: OWNER_EMAIL, password: PASSWORD }),
    });
    if (loginRes.ok) {
      const { data } = await loginRes.json();
      await fetch(`${API}/admin/reports/refresh`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.accessToken}` },
      });

      for (const period of ['day', 'month', 'semester', 'year']) {
        const dashRes = await fetch(`${API}/admin/reports/dashboard?period=${period}`, {
          headers: { Authorization: `Bearer ${data.accessToken}` },
        });
        if (dashRes.ok) {
          const dash = (await dashRes.json()).data;
          const activeBuckets = dash.timeline.filter((p) => p.netProfitCents > 0).length;
          console.log(
            `✔ Gráfico [${period.padEnd(8)}]: R$ ${(dash.summary.netProfitCents / 100).toFixed(2)} · ${dash.summary.appointmentsCompletedCount} atendimentos · ${activeBuckets} barras ativas · ${dash.topServices.length} top serviços`,
          );
        }
      }
    }
  } catch (err) {
    console.warn('⚠ Não foi possível chamar /admin/reports/refresh via HTTP:', err.message);
  }
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
