import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const data = JSON.parse(await readFile(new URL('./seed-data.json', import.meta.url), 'utf8'));
const baseUrl = new URL(process.env.SEED_API_URL ?? 'http://localhost:3001/api/v1');

async function request(method, path, { body, token, idempotent = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (idempotent) headers['Idempotency-Key'] = randomUUID();

  const url = `${baseUrl.href.replace(/\/$/, '')}${path}`;
  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    throw new Error(`${method} ${path}: falha ao conectar com ${baseUrl.origin}.`, { cause: error });
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || !Object.hasOwn(result, 'data')) {
    const code = result?.error?.code ?? 'INVALID_RESPONSE';
    const message = result?.error?.message ?? 'Confira o endereço e os logs da API.';
    const correlationId = response.headers.get('x-correlation-id');
    const trace = correlationId ? ` [X-Correlation-Id: ${correlationId}]` : '';
    throw new Error(`${method} ${path}: HTTP ${response.status} ${code} — ${message}${trace}`);
  }
  return result.data;
}

function seedDate() {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: data.tenant.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const datePart = (type) => Number(today.find((part) => part.type === type).value);
  const date = new Date(Date.UTC(datePart('year'), datePart('month') - 1, datePart('day') + 3));
  if (date.getUTCDay() === 0) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

async function seed() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(baseUrl.hostname)
    || !['http:', 'https:'].includes(baseUrl.protocol)
    || baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) {
    throw new Error('SEED_API_URL deve apontar para a API local, por exemplo http://localhost:3001/api/v1.');
  }

  await request('GET', '/health');
  const suffix = randomUUID().slice(0, 8);
  const tenantSlug = `mdv-seed-${suffix}`;
  const ownerEmail = `owner-${suffix}@example.test`;
  const ownerPassword = data.tenant.password;
  const registration = await request('POST', '/auth/register-tenant', {
    body: { ...data.tenant, slug: tenantSlug, ownerEmail },
  });
  console.log(`Tenant criado: ${tenantSlug} (${ownerEmail}).`);
  const token = registration.accessToken;
  const admin = (method, path, body, idempotent = false) =>
    request(method, path, { body, token, idempotent });

  await admin('PUT', '/admin/profile', data.profile);
  await admin('PUT', '/admin/settings', data.settings);
  const service = await admin('POST', '/admin/services', data.service);
  const professional = await admin('POST', '/admin/professionals', data.professional);
  const professionalPath = `/admin/professionals/${professional.id}`;
  await admin('PUT', `${professionalPath}/services`, {
    services: [{ serviceId: service.id, durationOverrideMin: null, priceOverrideCents: null }],
  });
  await admin('PUT', `${professionalPath}/working-hours`, {
    days: Array.from({ length: 6 }, (_, index) => ({
      weekday: index + 1,
      startTime: '09:00',
      endTime: index === 5 ? '17:00' : '19:00',
      breakStart: '12:00',
      breakEnd: index === 5 ? '13:00' : '13:30',
    })),
  });

  const bookingDate = seedDate();
  const selection = { professionalId: professional.id, serviceIds: [service.id] };
  const availability = new URLSearchParams({
    date: bookingDate,
    professionalId: professional.id,
    serviceIds: service.id,
  });
  const adminAvailability = await admin('GET', `/admin/appointments/availability?${availability}`);
  const manualSlot = adminAvailability.slots[0];
  if (!manualSlot) throw new Error(`A agenda não retornou horários livres para ${bookingDate}.`);
  const manual = await admin('POST', '/admin/appointments', {
    ...data.manualBooking, ...selection, startsAt: manualSlot.startsAt,
  }, true);

  const publicPath = `/public/${tenantSlug}`;
  const publicAvailability = await request('GET', `${publicPath}/availability?${availability}`);
  const publicSlot = publicAvailability.slots[0];
  if (!publicSlot) throw new Error(`A vitrine não retornou outro horário livre para ${bookingDate}.`);
  const quote = await request('POST', `${publicPath}/quote`, { body: selection });
  const booking = await request('POST', `${publicPath}/bookings`, {
    body: { ...data.publicBooking, ...selection, startsAt: publicSlot.startsAt },
    idempotent: true,
  });
  if (booking.totalNetCents !== quote.onSite.totalNetCents) {
    throw new Error('O total da reserva pública divergiu da cotação.');
  }

  console.log('Variáveis para o Postman:');
  console.log(JSON.stringify({
    baseUrl: baseUrl.href.replace(/\/$/, ''),
    tenantSlug,
    publicSlug: tenantSlug,
    ownerEmail,
    ownerPassword,
    tenantId: registration.user.tenantId,
    serviceId: service.id,
    professionalId: professional.id,
    appointmentId: manual.id,
    bookingCustomerId: manual.customerId,
    publicAppointmentId: booking.appointmentId,
    publicStatusToken: booking.statusToken,
    bookingDate,
    bookingRangeFrom: `${bookingDate}T03:00:00.000Z`,
    bookingRangeTo: new Date(Date.parse(`${bookingDate}T03:00:00.000Z`) + 86400000).toISOString(),
  }, null, 2));
}

try {
  await seed();
} catch (error) {
  console.error(`Seed interrompido: ${error.message}`);
  process.exitCode = 1;
}
