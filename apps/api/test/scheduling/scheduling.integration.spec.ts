import * as assert from 'node:assert/strict';
import { createHmac, generateKeyPairSync, randomUUID } from 'node:crypto';
import { it } from 'node:test';
import { UserRole } from '@mdv-barbearia-api/shared';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { PrismaClient } from '@prisma/client';
import * as cookieParser from 'cookie-parser';
import * as nodemailer from 'nodemailer';
import { Argon2PasswordHasherGateway } from '../../src/modules/auth/infra/gateways/argon2-password-hasher.gateway';
import { JwtRs256TokenGateway } from '../../src/modules/auth/infra/gateways/jwt-rs256-token.gateway';
import { CUSTOMER_OTP_CRYPTO, type CustomerOtpCrypto } from '../../src/modules/public-booking/domain/gateways/customer-otp-crypto.gateway';
import { CreateOnlineHoldCommand } from '../../src/modules/scheduling/application/commands/create-online-hold.command';
import { CreateBookingUseCase } from '../../src/modules/scheduling/application/use-cases/create-booking.use-case';
import { ExpireHoldUseCase } from '../../src/modules/scheduling/application/use-cases/expire-hold.use-case';
import { ExpireHoldWorker } from '../../src/modules/scheduling/infra/queues/expire-hold.worker';
import { BookingOperation } from '../../src/modules/scheduling/domain/enums/booking-operation.enum';
import { SlotUnavailableError } from '../../src/modules/scheduling/domain/errors/slot-unavailable.error';
import { BOOKING_REPOSITORY, type BookingRepository } from '../../src/modules/scheduling/domain/repositories/booking.repository';
import { UNIT_OF_WORK, type UnitOfWork } from '../../src/shared/domain/ports';
import { runPostmanCollection } from '../../test-support/run-postman-collection';

it('runs the scheduling, customer and public booking HTTP flows against PostgreSQL and Redis', {
  skip: !process.env.SCHEDULING_TEST_DATABASE_URL || !process.env.SCHEDULING_TEST_REDIS_URL,
  timeout: 45_000,
}, async (test) => {
  process.env.DATABASE_URL = process.env.SCHEDULING_TEST_APP_DATABASE_URL ?? process.env.SCHEDULING_TEST_DATABASE_URL;
  process.env.REDIS_URL = process.env.SCHEDULING_TEST_REDIS_URL;
  process.env.REPORTS_SCHEDULER_ENABLED = 'false';
  process.env.DISCORD_WEBHOOK_URL = '';
  process.env.SECRETS_ENCRYPTION_KEY = '00'.repeat(32);
  process.env.PASSWORD_RESET_SMTP_URL = 'smtps://smtp.example.test';
  process.env.PASSWORD_RESET_EMAIL_FROM = 'security@example.test';
  process.env.PASSWORD_RESET_PANEL_URL = 'https://panel.example.test/reset-password';
  const metaSecret = 'simulated-meta-app-secret';
  process.env.WHATSAPP_APP_SECRET = metaSecret;
  const resetEmails: { recipient: string; link: URL }[] = [];
  test.mock.method(nodemailer, 'createTransport', () => ({
    sendMail: async (message: nodemailer.SendMailOptions) => {
      const href = String(message.text).split('\n').find((line) => line.startsWith('https://'));
      assert.ok(href);
      resetEmails.push({ recipient: String(message.to), link: new URL(href) });
    },
  }));
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  process.env.JWT_PRIVATE_KEY_BASE64 = Buffer.from(keys.privateKey.export({ format: 'pem', type: 'pkcs8' })).toString('base64');
  process.env.JWT_PUBLIC_KEY_BASE64 = Buffer.from(keys.publicKey.export({ format: 'pem', type: 'spki' })).toString('base64');

  const { AppModule } = await import('../../src/app.module');
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false, rawBody: true });
  const prisma = new PrismaClient({ datasourceUrl: process.env.SCHEDULING_TEST_DATABASE_URL });
  try {
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    await app.listen(0, '127.0.0.1');
    const baseUrl = `${await app.getUrl()}/api/v1`;
    const tenantId = randomUUID();
    const slug = `agenda-${tenantId}`;
    const suspendedSlug = `suspensa-${tenantId}`;
    const secondSlug = `segunda-${tenantId}`;
    const professionalId = randomUUID();
    const professionalTwoId = randomUUID();
    const serviceId = randomUUID();
    const ownerId = randomUUID();
    const originalPassword = 'original-panel-password';
    const passwordHash = await new Argon2PasswordHasherGateway().hash(originalPassword);
    const receptionId = randomUUID();
    const phoneNumberId = randomUUID();
    const delivered: { code: string; buttonValue: string }[] = [];
    const botReplies: {
      type: string;
      text?: { body: string };
      interactive?: { body: { text: string }; action: { sections?: { rows: { id: string; title: string }[] }[] } };
    }[] = [];
    const originalFetch = globalThis.fetch;
    test.mock.method(globalThis, 'fetch', (input: Parameters<typeof fetch>[0], options?: RequestInit) => {
      if (typeof input === 'string' && input.startsWith('https://graph.facebook.com/') &&
          input.endsWith(`/${phoneNumberId}/messages`)) {
        const message = JSON.parse(String(options?.body));
        if (message.type === 'template') {
          assert.equal(message.template.name, 'customer_otp');
          const [body, button] = message.template.components;
          delivered.push({ code: body.parameters[0].text, buttonValue: button.parameters[0].text });
        } else {
          botReplies.push(message);
        }
        return Promise.resolve(Response.json({ messages: [{ id: `wamid-${randomUUID()}` }] }));
      }
      return originalFetch(input, options);
    });
    const localDate = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const weekday = new Date(localDate).getUTCDay();
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
      await tx.tenant.create({
        data: {
          id: tenantId, name: 'Integração Agenda', slug,
          settings: { create: { defaultPrepayDiscountPercent: 10 } },
          profile: { create: { description: 'Vitrine pública', otherLinks: { internal: 'private' } } },
        },
      });
      await tx.tenant.createMany({ data: [
        { name: 'Outra barbearia', slug: secondSlug, status: 'active' },
        { name: 'Barbearia suspensa', slug: suspendedSlug, status: 'suspended' },
      ] });
      await tx.professional.createMany({ data: [
        { id: professionalId, tenantId, name: 'Barbeiro A' },
        { id: professionalTwoId, tenantId, name: 'Barbeiro B' },
      ] });
      await tx.user.createMany({ data: [
        { id: ownerId, tenantId, email: 'owner@example.test', passwordHash, role: 'owner' },
        { id: receptionId, tenantId, email: 'reception@example.test', passwordHash: 'unused', role: 'reception' },
      ] });
      await tx.service.create({ data: { id: serviceId, tenantId, name: 'Corte', durationMin: 30, priceCents: 5500 } });
      await tx.professionalService.create({
        data: { tenantId, professionalId, serviceId, priceOverrideCents: 6000 },
      });
      await tx.workingHour.create({
        data: { tenantId, professionalId, weekday, startTime: '09:00', endTime: '18:00' },
      });
    });

    const tokens = new JwtRs256TokenGateway(app.get(ConfigService));
    const owner = tokens.signStaffAccessToken({
      userId: ownerId, tenantId, role: UserRole.OWNER, professionalId: null, canRegisterPayments: true,
    }).accessToken;
    const otherProfessional = tokens.signStaffAccessToken({
      userId: randomUUID(), tenantId, role: UserRole.PROFESSIONAL,
      professionalId: professionalTwoId, canRegisterPayments: false,
    }).accessToken;
    const reception = tokens.signStaffAccessToken({
      userId: receptionId, tenantId, role: UserRole.RECEPTION, professionalId: null, canRegisterPayments: false,
    }).accessToken;

    async function request(path: string, method = 'GET', body?: unknown, key?: string, token = owner) {
      const response = await fetch(`${baseUrl}/admin/${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          ...(key ? { 'Idempotency-Key': key } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    }

    const configured = await request('whatsapp/account', 'PUT', {
      phoneNumberId, wabaId: 'test-waba', accessToken: 'test-provider-token-placeholder',
      botEnabled: true, skipHealthCheck: true,
    });
    assert.equal(configured.status, 200, JSON.stringify(configured.body));
    assert.equal((await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } })).whatsappPhoneNumberId, phoneNumberId);

    const availability = await request(`appointments/availability?date=${localDate}&professionalId=${professionalId}&serviceIds=${serviceId}`);
    assert.equal(availability.status, 200, JSON.stringify(availability.body));
    const [first, , conflictSlot] = availability.body.data.slots;
    const booking = {
      source: 'manual', professionalId, serviceIds: [serviceId], startsAt: first.startsAt,
      customer: { name: 'Cliente', phoneE164: '+5582999994321', whatsappOptIn: true },
    };
    const key = randomUUID();
    const [initial, replay] = await Promise.all([
      request('appointments', 'POST', booking, key),
      request('appointments', 'POST', booking, key),
    ]);
    assert.equal(initial.status, 201, JSON.stringify(initial.body));
    assert.equal(replay.status, 201, JSON.stringify(replay.body));
    assert.deepEqual(initial.body, replay.body);
    assert.equal(initial.body.data.totalNetCents, 6000);
    const afterBooking = await request(`appointments/availability?date=${localDate}&professionalId=${professionalId}&serviceIds=${serviceId}`);
    assert.equal(afterBooking.body.data.slots.some((slot: { startsAt: string }) => slot.startsAt === first.startsAt), false);

    const bookingId = initial.body.data.id;
    const customerId = initial.body.data.customerId;
    const writer = app.get<BookingRepository>(BOOKING_REPOSITORY);
    const unitOfWork = app.get<UnitOfWork>(UNIT_OF_WORK);
    await assert.rejects(unitOfWork.runInTenantTransaction(tenantId, () => writer.save({
      tenantId, key: randomUUID(), requestHash: 'overlapping-booking',
      operation: BookingOperation.ADMIN, source: 'manual', paymentMode: 'on_site',
      result: { ...initial.body.data, id: randomUUID() },
    })), SlotUnavailableError);
    const changed = await request('appointments', 'POST', { ...booking, startsAt: conflictSlot.startsAt }, key);
    assert.equal(changed.status, 409);
    assert.equal(changed.body.error.code, 'IDEMPOTENCY_CONFLICT');
    const contenders = await Promise.all([
      request('appointments', 'POST', { ...booking, startsAt: conflictSlot.startsAt }, randomUUID()),
      request('appointments', 'POST', { ...booking, startsAt: conflictSlot.startsAt }, randomUUID()),
    ]);
    assert.deepEqual(contenders.map(({ status }) => status).sort(), [201, 409]);
    assert.equal(contenders.find(({ status }) => status === 409)?.body.error.code, 'SLOT_UNAVAILABLE');

    const anotherTenant = tokens.signStaffAccessToken({
      userId: randomUUID(), tenantId: randomUUID(), role: UserRole.OWNER, professionalId: null,
      canRegisterPayments: true,
    }).accessToken;
    assert.equal((await request(`appointments/${bookingId}`, 'GET', undefined, undefined, anotherTenant)).status, 404);

    assert.equal((await request(`appointments/${bookingId}`, 'GET', undefined, undefined, otherProfessional)).status, 404);
    assert.equal((await request(`customers/${customerId}`, 'PATCH', { whatsappOptIn: false }, undefined, otherProfessional)).status, 403);
    const optedOut = await request(`customers/${customerId}`, 'PATCH', { whatsappOptIn: false });
    assert.equal(optedOut.status, 200);
    assert.equal(optedOut.body.data.whatsappOptIn, false);
    assert.ok(optedOut.body.data.optOutAt);
    const history = await request(`customers/${customerId}`);
    assert.equal(history.body.data.appointments.length, 2);
    const otherHistory = await request(`customers/${customerId}`, 'GET', undefined, undefined, otherProfessional);
    assert.deepEqual(otherHistory.body.data.appointments, []);

    const rescheduled = await request(`appointments/${bookingId}`, 'PATCH', { startsAt: `${localDate}T14:00:00.000Z` });
    assert.equal(rescheduled.status, 200, JSON.stringify(rescheduled.body));
    assert.equal(rescheduled.body.data.items[0].priceNetCents, 6000);
    assert.equal((await request(`appointments/${bookingId}`, 'PATCH', { status: 'in_progress' })).status, 200);
    const extra = await request(`appointments/${bookingId}/items`, 'POST', { serviceId });
    assert.equal(extra.status, 200, JSON.stringify(extra.body));
    assert.equal(extra.body.data.items.find((item: { isExtra: boolean }) => item.isExtra).discountCents, 0);
    assert.equal(extra.body.data.totalNetCents, 12000);
    const discount = await request(`appointments/${bookingId}/manual-discount`, 'POST', {
      amountCents: 1500, reason: 'Cortesia de teste',
    });
    assert.equal(discount.status, 200, JSON.stringify(discount.body));
    assert.equal(discount.body.data.remainingCents, 10500);
    assert.ok(discount.body.data.timeline.some(({ action }: { action: string }) => action === 'appointment.manual_discount'));
    const discountPath = `appointments/${bookingId}/manual-discount`;
    const receptionDiscount = { amountCents: 500, reason: 'Desconto autorizado' };
    assert.equal((await request(discountPath, 'POST', receptionDiscount, undefined, reception)).status, 403);
    assert.equal((await request('settings', 'PUT', { receptionManualDiscountLimitCents: 500 })).status, 200);
    assert.equal((await request(discountPath, 'POST', { ...receptionDiscount, amountCents: 501 }, undefined, reception)).status, 403);
    assert.equal((await request(discountPath, 'POST', receptionDiscount, undefined, reception)).status, 200);

    const walkIn = await request('appointments', 'POST', {
      source: 'walk_in', professionalId, serviceIds: [serviceId], startsAt: `${localDate}T15:02:00.000Z`,
    }, randomUUID());
    assert.equal(walkIn.status, 201, JSON.stringify(walkIn.body));
    assert.equal(walkIn.body.data.status, 'in_progress');
    assert.equal(walkIn.body.data.customerId, null);

    const create = app.get(CreateBookingUseCase);
    const onlineCommand = new CreateOnlineHoldCommand(randomUUID(), {
      source: 'web', paymentMethod: 'pix', professionalId, serviceIds: [serviceId],
      startsAt: `${localDate}T16:00:00.000Z`, customerId,
    });
    const online = await create.hold(tenantId, onlineCommand);
    assert.equal(online.status, 'hold');
    assert.ok(online.holdExpiresAt && Date.parse(online.holdExpiresAt) > Date.now() + 9 * 60_000);
    assert.deepEqual(await create.hold(tenantId, onlineCommand), online);

    const expiresAt = new Date(Date.now() + 1_000);
    const hold = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
      return tx.appointment.create({ data: {
        tenantId, professionalId, status: 'hold',
        startsAt: new Date(`${localDate}T17:00:00Z`), endsAt: new Date(`${localDate}T17:30:00Z`),
        totalGrossCents: 6000, totalNetCents: 6000, holdExpiresAt: expiresAt,
      } });
    });
    const expire = app.get(ExpireHoldUseCase);
    await app.get(ExpireHoldWorker).schedule({ tenantId, appointmentId: hold.id }, expiresAt);
    let expired = await request(`appointments/${hold.id}`);
    for (let attempt = 0; attempt < 40 && expired.body.data.status === 'hold'; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      expired = await request(`appointments/${hold.id}`);
    }
    assert.equal(await expire.execute({ tenantId, appointmentId: hold.id }), false);
    assert.equal(expired.body.data.status, 'expired');
    assert.equal(expired.body.data.financialStatus, 'unpaid');

    async function publicRequest(
      path: string, method = 'GET', body?: unknown, idempotencyKey?: string, statusToken?: string,
    ) {
      const response = await fetch(`${baseUrl}/public/${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
          ...(statusToken ? { Authorization: `Bearer ${statusToken}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    }

    const storefront = await publicRequest(slug);
    assert.equal(storefront.status, 200, JSON.stringify(storefront.body));
    assert.equal(storefront.body.data.tenant.slug, slug);
    assert.equal(storefront.body.data.discountBanner.maxPercent, 10);
    assert.deepEqual(storefront.body.data.services.map(({ id }: { id: string }) => id), [serviceId]);
    assert.ok(!('otherLinks' in storefront.body.data.profile));
    assert.equal((await publicRequest(suspendedSlug)).status, 404);

    const open = await publicRequest(`${slug}/availability?date=${localDate}&professionalId=any&serviceIds=${serviceId}`);
    assert.equal(open.status, 200, JSON.stringify(open.body));
    const publicSlot = open.body.data.slots.find(({ startsAt }: { startsAt: string }) =>
      startsAt === `${localDate}T18:00:00.000Z`,
    );
    assert.equal(publicSlot.professionalId, professionalId);
    const quoted = await publicRequest(`${slug}/quote`, 'POST', { professionalId, serviceIds: [serviceId] });
    assert.equal(quoted.status, 200, JSON.stringify(quoted.body));
    assert.equal(quoted.body.data.onSite.totalNetCents, 6000);
    assert.equal(quoted.body.data.onlinePix.totalNetCents, 5400);

    const publicBody = {
      professionalId, serviceIds: [serviceId], startsAt: publicSlot.startsAt, paymentMode: 'on_site',
      customer: { name: 'Cliente do site', phoneE164: '+5582999995432' },
    };
    const publicKey = randomUUID();
    const publiclyCreated = await publicRequest(`${slug}/bookings`, 'POST', publicBody, publicKey);
    assert.equal(publiclyCreated.status, 201, JSON.stringify(publiclyCreated.body));
    assert.equal(publiclyCreated.body.data.status, 'confirmed');
    assert.equal(publiclyCreated.body.data.financialStatus, 'unpaid');
    assert.equal(publiclyCreated.body.data.totalNetCents, quoted.body.data.onSite.totalNetCents);
    assert.deepEqual(await publicRequest(`${slug}/bookings`, 'POST', publicBody, publicKey), publiclyCreated);
    const { appointmentId, statusToken } = publiclyCreated.body.data;
    assert.equal((await publicRequest(`${slug}/bookings/${appointmentId}/status`)).status, 404);
    assert.equal((await publicRequest(`${secondSlug}/bookings/${appointmentId}/status`, 'GET', undefined, undefined, statusToken)).status, 404);
    const publicStatus = await publicRequest(`${slug}/bookings/${appointmentId}/status`, 'GET', undefined, undefined, statusToken);
    assert.deepEqual(publicStatus.body.data, { appointmentId, status: 'confirmed', financialStatus: 'unpaid', holdExpiresAt: null });
    assert.equal((await publicRequest(`${slug}/bookings`, 'POST', { ...publicBody, paymentMode: 'prepaid_full' }, randomUUID())).status, 400);

    const otpPhone = publicBody.customer.phoneE164;
    const requested = await publicRequest(`${slug}/otp/request`, 'POST', { phoneE164: otpPhone });
    assert.equal(requested.status, 200, JSON.stringify(requested.body));
    assert.equal(requested.body.data, null);
    assert.deepEqual(await publicRequest(`${slug}/otp/request`, 'POST', { phoneE164: '+5582999998765' }), requested);
    for (let attempt = 0; attempt < 40 && delivered.length === 0; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.equal(delivered.length, 1);
    const [{ code, buttonValue }] = delivered;
    assert.equal(code, buttonValue);
    const wrongCode = code === '000000' ? '000001' : '000000';
    assert.equal((await publicRequest(`${slug}/otp/verify`, 'POST', { phoneE164: otpPhone, code: wrongCode })).status, 401);
    const verified = await Promise.all([
      publicRequest(`${slug}/otp/verify`, 'POST', { phoneE164: otpPhone, code }),
      publicRequest(`${slug}/otp/verify`, 'POST', { phoneE164: otpPhone, code }),
    ]);
    assert.deepEqual(verified.map(({ status }) => status).sort(), [200, 401]);
    const { accessToken, expiresInSeconds } = verified.find(({ status }) => status === 200)!.body.data;
    assert.equal(expiresInSeconds, 1800);
    const customerBookings = `${slug}/my-bookings`;
    assert.equal((await publicRequest(customerBookings, 'GET', undefined, undefined, statusToken)).status, 401);
    assert.equal((await publicRequest(customerBookings, 'GET', undefined, undefined, owner)).status, 401);
    assert.equal((await publicRequest(`${secondSlug}/my-bookings`, 'GET', undefined, undefined, accessToken)).status, 401);

    const listed = await publicRequest(customerBookings, 'GET', undefined, undefined, accessToken);
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    assert.deepEqual(listed.body.data.map(({ id }: { id: string }) => id), [appointmentId]);
    assert.equal((await publicRequest(`${customerBookings}/${bookingId}`, 'DELETE', undefined, undefined, accessToken)).status, 404);
    const clientRescheduled = await publicRequest(`${customerBookings}/${appointmentId}/reschedule`, 'PATCH', {
      startsAt: `${localDate}T19:00:00.000Z`,
    }, undefined, accessToken);
    assert.equal(clientRescheduled.status, 200, JSON.stringify(clientRescheduled.body));
    assert.equal(clientRescheduled.body.data.startsAt, `${localDate}T19:00:00.000Z`);
    assert.equal(clientRescheduled.body.data.totalNetCents, quoted.body.data.onSite.totalNetCents);
    const clientCancelled = await publicRequest(`${customerBookings}/${appointmentId}`, 'DELETE', undefined, undefined, accessToken);
    assert.equal(clientCancelled.status, 200, JSON.stringify(clientCancelled.body));
    assert.equal(clientCancelled.body.data.status, 'cancelled');

    for (let attempt = 0; attempt < 3; attempt++) {
      assert.equal((await publicRequest(`${slug}/otp/request`, 'POST', { phoneE164: otpPhone })).status, 200);
    }
    const activeOtp = await prisma.otpCode.findFirst({
      where: { tenantId, phoneE164: otpPhone, consumedAt: null },
      select: { id: true, codeHash: true, attempts: true },
    });
    assert.equal(await prisma.otpCode.count({ where: { tenantId, phoneE164: otpPhone } }), 3);
    assert.equal(activeOtp?.codeHash.length, 64);
    assert.equal(activeOtp?.attempts, 0);
    assert.ok(activeOtp);
    const otpCrypto = app.get<CustomerOtpCrypto>(CUSTOMER_OTP_CRYPTO);
    for (let attempt = 0; attempt < 40 && delivered.length < 3; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const activeCode = delivered.find(({ code }) =>
      otpCrypto.matches(activeOtp.codeHash, otpCrypto.hash(tenantId, otpPhone, activeOtp.id, code)),
    )?.code;
    assert.ok(activeCode);
    const incorrect = activeCode === '000000' ? '000001' : '000000';
    for (let attempt = 0; attempt < 5; attempt++) {
      assert.equal((await publicRequest(`${slug}/otp/verify`, 'POST', { phoneE164: otpPhone, code: incorrect })).status, 401);
    }
    assert.equal((await publicRequest(`${slug}/otp/verify`, 'POST', { phoneE164: otpPhone, code: activeCode })).status, 401);
    assert.equal((await prisma.otpCode.findUnique({ where: { id: activeOtp.id } }))?.attempts, 5);

    const botPhone = '+5582999997777';
    async function receiveBot(input: { text?: string; selection?: string }, id = `wamid-${randomUUID()}`, expectedReplies = 1) {
      const before = botReplies.length;
      const message = input.selection
        ? { type: 'interactive', interactive: { list_reply: { id: input.selection } } }
        : { type: 'text', text: { body: input.text } };
      const body = JSON.stringify({
        entry: [{ changes: [{ value: {
          metadata: { phone_number_id: phoneNumberId },
          messages: [{ id, from: botPhone.slice(1), timestamp: Math.floor(Date.now() / 1000), ...message }],
        } }] }],
      });
      const signature = createHmac('sha256', metaSecret).update(body).digest('hex');
      const response = await fetch(`${baseUrl}/webhooks/whatsapp`, {
        method: 'POST', body, headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': `sha256=${signature}` },
      });
      assert.equal(response.status, 200);
      const ack = await response.json();
      for (let attempt = 0; attempt < 40 && botReplies.length < before + expectedReplies; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      const replies = botReplies.slice(before);
      assert.equal(replies.length, expectedReplies);
      return { replies, ack };
    }

    await receiveBot({ text: 'Oi' });
    await receiveBot({ selection: 'menu:book' });
    await receiveBot({ selection: `svc:${serviceId}` });
    await receiveBot({ selection: 'prof:any' });
    const offered = await receiveBot({ selection: `date:${localDate}` });
    const offeredSlot = offered.replies[0].interactive?.action.sections?.[0].rows[0];
    assert.ok(offeredSlot);
    const startsAtFromSlot = (slotId: string) => slotId.slice(`slot:${professionalId}:`.length);
    const quotedInBot = await receiveBot({ selection: offeredSlot.id });
    assert.match(quotedInBot.replies[0].interactive?.body.text ?? '', /60,00/);
    const claimed = await publicRequest(`${slug}/bookings`, 'POST', {
      ...publicBody, startsAt: startsAtFromSlot(offeredSlot.id),
    }, randomUUID());
    assert.equal(claimed.status, 201, JSON.stringify(claimed.body));
    const askName = await receiveBot({ selection: 'pay:on_site' });
    assert.match(askName.replies[0].text?.body ?? '', /Qual nome/);
    const conflict = await receiveBot({ text: 'Cliente do Bot' }, undefined, 2);
    assert.ok(conflict.replies.some((reply) => reply.text?.body.includes('não está mais disponível')));
    const newSlots = conflict.replies.find(({ interactive }) => interactive)?.interactive?.action.sections?.[0].rows;
    assert.ok(newSlots?.length);
    assert.ok(newSlots.every(({ id }) => id !== offeredSlot.id));
    await receiveBot({ selection: newSlots[0].id });
    await prisma.professionalService.update({
      where: { tenantId_professionalId_serviceId: { tenantId, professionalId, serviceId } },
      data: { priceOverrideCents: 6500 },
    });
    const changedQuote = await receiveBot({ selection: 'pay:on_site' });
    assert.match(changedQuote.replies[0].interactive?.body.text ?? '', /O preço mudou.*65,00/s);
    assert.equal(await prisma.appointment.count({ where: { tenantId, source: 'whatsapp_bot' } }), 0);
    const requestId = `wamid-${randomUUID()}`;
    const confirmed = await receiveBot({ selection: 'pay:on_site' }, requestId);
    assert.match(confirmed.replies[0].text?.body ?? '', /Reserva confirmada.*65,00/s);
    const repeated = await receiveBot({ selection: 'pay:on_site' }, requestId, 0);
    assert.equal(repeated.ack.data.processedEvents, 0);
    const botBookings = await prisma.appointment.findMany({
      where: { tenantId, source: 'whatsapp_bot', customer: { phoneE164: botPhone } },
      select: { status: true, financialStatus: true, startsAt: true, totalNetCents: true },
    });
    assert.deepEqual(botBookings, [{
      status: 'confirmed', financialStatus: 'unpaid', totalNetCents: 6500,
      startsAt: new Date(startsAtFromSlot(newSlots[0].id)),
    }]);

    if (process.env.SCHEDULING_TEST_NEWMAN_PATH) {
      await runPostmanCollection(process.env.SCHEDULING_TEST_NEWMAN_PATH, {
        baseUrl, serviceId, professionalId, publicSlug: slug, bookingDate: localDate,
        accessToken: owner, barberAccessToken: otherProfessional,
        bookingRangeFrom: `${localDate}T00:00:00.000Z`, bookingRangeTo: `${localDate}T23:59:59.000Z`,
      });
    }

    function authRequest(route: string, body?: unknown, cookie?: string) {
      return fetch(`${baseUrl}/auth/${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    }
    const staffLogin = { tenantSlug: slug, email: 'owner@example.test', password: originalPassword };
    const sessions = await Promise.all([authRequest('login', staffLogin), authRequest('login', staffLogin)]);
    assert.deepEqual(sessions.map(({ status }) => status), [200, 200]);
    const cookies = sessions.map((session) => session.headers.get('set-cookie')?.split(';')[0]);
    assert.ok(cookies.every((cookie) => cookie?.startsWith('refresh_token=')));

    const resetRequested = await authRequest('password-reset/request', { tenantSlug: slug, email: staffLogin.email });
    const unknownRequested = await authRequest('password-reset/request', { tenantSlug: slug, email: 'unknown@example.test' });
    assert.equal(resetRequested.status, 200);
    assert.equal(unknownRequested.status, 200);
    assert.deepEqual(await resetRequested.json(), await unknownRequested.json());
    for (let attempt = 0; attempt < 40 && !resetEmails.length; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.equal(resetEmails.length, 1);
    const [{ recipient, link }] = resetEmails;
    assert.equal(recipient, staffLogin.email);
    assert.equal(link.origin + link.pathname, 'https://panel.example.test/reset-password');
    assert.equal(link.search, '');
    const fragment = new URLSearchParams(link.hash.slice(1));
    assert.equal(fragment.get('tenantSlug'), slug);
    const token = fragment.get('token');
    assert.ok(token);
    const savedReset = await prisma.passwordResetToken.findFirstOrThrow({ where: { tenantId, userId: ownerId } });
    assert.match(savedReset.tokenHash, /^[0-9a-f]{64}$/);
    assert.notEqual(savedReset.tokenHash, token);

    const newPassword = 'changed-panel-password';
    const confirm = { tenantSlug: slug, token, newPassword };
    assert.equal((await authRequest('password-reset/confirm', { ...confirm, tenantSlug: secondSlug })).status, 401);
    const resets = await Promise.all([
      authRequest('password-reset/confirm', confirm), authRequest('password-reset/confirm', confirm),
    ]);
    assert.deepEqual(resets.map(({ status }) => status).sort(), [200, 401]);
    assert.equal(await prisma.refreshToken.count({ where: { tenantId, userId: ownerId, revokedAt: null } }), 0);
    for (const cookie of cookies) {
      assert.equal((await authRequest('refresh', undefined, cookie)).status, 401);
    }
    assert.equal((await authRequest('login', staffLogin)).status, 401);
    assert.equal((await authRequest('login', { ...staffLogin, password: newPassword })).status, 200);
  } finally {
    await app.close();
    await prisma.$disconnect();
  }
});
