import {
  FeeSource,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
  ReconciliationStatus,
  UserRole,
} from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CommandValidationError,
  ForbiddenError,
  ResourceNotFoundError,
} from '../../../../shared/domain/errors';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import {
  AUDIT_LOGGER,
  UNIT_OF_WORK,
  type AuditLogger,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import {
  CASH_SESSION_REPOSITORY,
  type CashSessionRepository,
} from '../../../cash-register/domain/repositories';
import { PaymentAmountExceedsBalanceError } from '../../domain/errors';
import {
  PAYMENT_PROVIDER,
  type PaymentProvider,
} from '../../domain/ports';
import {
  PAYMENTS_REPOSITORY,
  type PaymentsRepository,
} from '../../domain/repositories';
import { recomputeAppointmentFinancialState } from '../../domain/services';

export interface CounterPixCreatedResult {
  readonly paymentId: string;
  readonly provider: string;
  readonly providerPaymentId: string;
  readonly amountCents: number;
  readonly qrCode: string;
  readonly qrCodeBase64: string | null;
  readonly expiresAt: string;
  readonly isSandbox: boolean;
}

export interface PaymentLinkCreatedResult {
  readonly paymentId: string;
  readonly provider: string;
  readonly providerPaymentId: string;
  readonly amountCents: number;
  readonly checkoutUrl: string;
  readonly expiresAt: string;
  readonly isSandbox: boolean;
}

export type OnlinePaymentMethod =
  | typeof PaymentMethod.PIX
  | typeof PaymentMethod.CREDIT_CARD;

export interface OnlineBookingChargeResult {
  readonly paymentId: string;
  readonly provider: string;
  readonly providerPaymentId: string;
  readonly method: OnlinePaymentMethod;
  readonly qrCode: string | null;
  readonly qrCodeBase64: string | null;
  readonly checkoutUrl: string | null;
  readonly expiresAt: string;
  readonly isSandbox: boolean;
}

@Injectable()
export class CreateCounterPixUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
    @Inject(CASH_SESSION_REPOSITORY)
    private readonly cashSessionRepository: CashSessionRepository,
    @Inject(PAYMENT_PROVIDER)
    private readonly paymentProvider: PaymentProvider,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  async execute(
    actor: AuthenticatedUser,
    appointmentId: string,
    idempotencyKey: string,
    requestedAmountCents?: number,
  ): Promise<CounterPixCreatedResult> {
    if (!idempotencyKey || idempotencyKey.trim().length < 8) {
      throw new CommandValidationError([
        {
          path: 'Idempotency-Key',
          message: 'Cabeçalho Idempotency-Key é obrigatório.',
          code: 'custom',
        },
      ]);
    }

    return this.unitOfWork.runInTenantTransaction(actor.tenantId, async () => {
      const ctx = await this.paymentsRepository.findAppointmentContext(
        actor.tenantId,
        appointmentId,
      );
      if (!ctx) {
        throw new ResourceNotFoundError('Atendimento não encontrado.');
      }
      if (
        actor.role === UserRole.PROFESSIONAL &&
        actor.professionalId !== ctx.professionalId
      ) {
        throw new ForbiddenError(
          'Profissional só pode gerar QR Pix nos próprios atendimentos.',
        );
      }

      const financial = recomputeAppointmentFinancialState(
        ctx.totalNetCents,
        ctx.payments,
      );
      const amountCents = requestedAmountCents ?? financial.remainingCents;
      if (amountCents <= 0 || amountCents > financial.remainingCents) {
        throw new PaymentAmountExceedsBalanceError(financial.remainingCents);
      }

      const expiresAt = new Date(Date.now() + 15 * 60_000);
      const charge = await this.paymentProvider.createPixCharge({
        tenantId: actor.tenantId,
        appointmentId,
        amountCents,
        description: `Atendimento #${appointmentId.slice(0, 8)}`,
        payerEmail: 'cliente@mdvbarbearia.local',
        payerName: 'Cliente Balcão',
        idempotencyKey,
        expiresAt,
      });

      const openSession = await this.cashSessionRepository.findCurrentOpen(
        actor.tenantId,
      );

      const created = await this.paymentsRepository.createPayment({
        tenantId: actor.tenantId,
        appointmentId,
        method: PaymentMethod.PIX,
        channel: PaymentChannel.BALCAO_PSP_PIX,
        status: PaymentStatus.PENDING,
        reconciliationStatus: ReconciliationStatus.PENDING_REVIEW,
        installments: 1,
        grossCents: amountCents,
        pspFeeCents: 0,
        feeSource: FeeSource.NONE,
        platformFeeCents: 0,
        netCents: amountCents,
        cashTenderedCents: null,
        cashChangeCents: null,
        posTerminalId: null,
        externalAccountId: null,
        cashSessionId: openSession?.id ?? null,
        recordedByUserId: actor.userId,
        nsuAuthCode: null,
        receiptUrl: null,
        provider: charge.provider,
        providerPaymentId: charge.providerPaymentId,
        idempotencyKey,
        paidAt: null,
      });

      await this.auditLogger.record({
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'COUNTER_PIX_GENERATED',
        entity: 'payments',
        entityId: created.id,
        after: {
          appointmentId,
          amountCents,
          provider: charge.provider,
          providerPaymentId: charge.providerPaymentId,
        },
      });

      return {
        paymentId: created.id,
        provider: charge.provider,
        providerPaymentId: charge.providerPaymentId,
        amountCents,
        qrCode: charge.qrCode,
        qrCodeBase64: charge.qrCodeBase64,
        expiresAt: charge.expiresAt.toISOString(),
        isSandbox: this.paymentProvider.isSandbox,
      };
    });
  }
}

@Injectable()
export class CreatePaymentLinkUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
    @Inject(PAYMENT_PROVIDER)
    private readonly paymentProvider: PaymentProvider,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
    private readonly configService?: ConfigService,
  ) {}

  async execute(
    actor: AuthenticatedUser,
    appointmentId: string,
    idempotencyKey: string,
  ): Promise<PaymentLinkCreatedResult> {
    if (!idempotencyKey || idempotencyKey.trim().length < 8) {
      throw new CommandValidationError([
        {
          path: 'Idempotency-Key',
          message: 'Cabeçalho Idempotency-Key é obrigatório.',
          code: 'custom',
        },
      ]);
    }

    return this.unitOfWork.runInTenantTransaction(actor.tenantId, async () => {
      const ctx = await this.paymentsRepository.findAppointmentContext(
        actor.tenantId,
        appointmentId,
      );
      if (!ctx) {
        throw new ResourceNotFoundError('Atendimento não encontrado.');
      }
      const financial = recomputeAppointmentFinancialState(
        ctx.totalNetCents,
        ctx.payments,
      );
      if (financial.remainingCents <= 0) {
        throw new PaymentAmountExceedsBalanceError(0);
      }

      const siteUrl =
        this.configService?.get<string>('SITE_URL') ?? 'http://localhost:3000';
      const expiresAt = new Date(Date.now() + 60 * 60_000);
      const checkout = await this.paymentProvider.createCardCheckout({
        tenantId: actor.tenantId,
        appointmentId,
        amountCents: financial.remainingCents,
        description: `Pagamento comanda #${appointmentId.slice(0, 8)}`,
        payerEmail: 'cliente@mdvbarbearia.local',
        idempotencyKey,
        returnUrl: `${siteUrl.replace(/\/+$/, '')}/admin`,
        expiresAt,
      });

      const created = await this.paymentsRepository.createPayment({
        tenantId: actor.tenantId,
        appointmentId,
        method: PaymentMethod.CREDIT_CARD,
        channel: PaymentChannel.ONLINE_PSP,
        status: PaymentStatus.PENDING,
        reconciliationStatus: ReconciliationStatus.PENDING_REVIEW,
        installments: 1,
        grossCents: financial.remainingCents,
        pspFeeCents: 0,
        feeSource: FeeSource.NONE,
        platformFeeCents: 0,
        netCents: financial.remainingCents,
        cashTenderedCents: null,
        cashChangeCents: null,
        posTerminalId: null,
        externalAccountId: null,
        cashSessionId: null,
        recordedByUserId: actor.userId,
        nsuAuthCode: null,
        receiptUrl: null,
        provider: checkout.provider,
        providerPaymentId: checkout.providerPaymentId,
        idempotencyKey,
        paidAt: null,
      });

      await this.auditLogger.record({
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'PAYMENT_LINK_GENERATED',
        entity: 'payments',
        entityId: created.id,
        after: {
          appointmentId,
          amountCents: financial.remainingCents,
          provider: checkout.provider,
        },
      });

      return {
        paymentId: created.id,
        provider: checkout.provider,
        providerPaymentId: checkout.providerPaymentId,
        amountCents: financial.remainingCents,
        checkoutUrl: checkout.checkoutUrl,
        expiresAt: checkout.expiresAt.toISOString(),
        isSandbox: this.paymentProvider.isSandbox,
      };
    });
  }
}

@Injectable()
export class InitiateOnlineBookingPaymentUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
    @Inject(PAYMENT_PROVIDER)
    private readonly paymentProvider: PaymentProvider,
    private readonly configService?: ConfigService,
  ) {}

  execute(input: {
    tenantId: string;
    tenantSlug: string;
    appointmentId: string;
    amountCents: number;
    method: OnlinePaymentMethod;
    payerName: string;
    payerEmail?: string | null;
    idempotencyKey: string;
    expiresAt: Date;
  }): Promise<OnlineBookingChargeResult> {
    return this.unitOfWork.runInTenantTransaction(input.tenantId, async () => {
      const payerEmail = input.payerEmail ?? 'cliente@mdvbarbearia.local';
      const siteUrl =
        this.configService?.get<string>('SITE_URL') ?? 'http://localhost:3000';
      const returnUrl = `${siteUrl.replace(/\/+$/, '')}/${encodeURIComponent(input.tenantSlug)}?retorno_cartao=${encodeURIComponent(input.appointmentId)}`;

      if (input.method === PaymentMethod.PIX) {
        const pix = await this.paymentProvider.createPixCharge({
          tenantId: input.tenantId,
          appointmentId: input.appointmentId,
          amountCents: input.amountCents,
          description: `Reserva antecipada #${input.appointmentId.slice(0, 8)}`,
          payerEmail,
          payerName: input.payerName,
          idempotencyKey: `${input.idempotencyKey}:pix`,
          expiresAt: input.expiresAt,
        });

        const payment = await this.paymentsRepository.createPayment({
          tenantId: input.tenantId,
          appointmentId: input.appointmentId,
          method: PaymentMethod.PIX,
          channel: PaymentChannel.ONLINE_PSP,
          status: PaymentStatus.PENDING,
          reconciliationStatus: ReconciliationStatus.PENDING_REVIEW,
          installments: 1,
          grossCents: input.amountCents,
          pspFeeCents: 0,
          feeSource: FeeSource.NONE,
          platformFeeCents: 0,
          netCents: input.amountCents,
          cashTenderedCents: null,
          cashChangeCents: null,
          posTerminalId: null,
          externalAccountId: null,
          cashSessionId: null,
          recordedByUserId: null,
          nsuAuthCode: null,
          receiptUrl: null,
          provider: pix.provider,
          providerPaymentId: pix.providerPaymentId,
          idempotencyKey: `${input.idempotencyKey}:pix`,
          paidAt: null,
        });

        return {
          paymentId: payment.id,
          provider: pix.provider,
          providerPaymentId: pix.providerPaymentId,
          method: PaymentMethod.PIX,
          qrCode: pix.qrCode,
          qrCodeBase64: pix.qrCodeBase64,
          checkoutUrl: null,
          expiresAt: pix.expiresAt.toISOString(),
          isSandbox: this.paymentProvider.isSandbox,
        };
      }

      const card = await this.paymentProvider.createCardCheckout({
        tenantId: input.tenantId,
        appointmentId: input.appointmentId,
        amountCents: input.amountCents,
        description: `Reserva antecipada #${input.appointmentId.slice(0, 8)}`,
        payerEmail,
        idempotencyKey: `${input.idempotencyKey}:card`,
        returnUrl,
        expiresAt: input.expiresAt,
      });

      const payment = await this.paymentsRepository.createPayment({
        tenantId: input.tenantId,
        appointmentId: input.appointmentId,
        method: PaymentMethod.CREDIT_CARD,
        channel: PaymentChannel.ONLINE_PSP,
        status: PaymentStatus.PENDING,
        reconciliationStatus: ReconciliationStatus.PENDING_REVIEW,
        installments: 1,
        grossCents: input.amountCents,
        pspFeeCents: 0,
        feeSource: FeeSource.NONE,
        platformFeeCents: 0,
        netCents: input.amountCents,
        cashTenderedCents: null,
        cashChangeCents: null,
        posTerminalId: null,
        externalAccountId: null,
        cashSessionId: null,
        recordedByUserId: null,
        nsuAuthCode: null,
        receiptUrl: null,
        provider: card.provider,
        providerPaymentId: card.providerPaymentId,
        idempotencyKey: `${input.idempotencyKey}:card`,
        paidAt: null,
      });

      return {
        paymentId: payment.id,
        provider: card.provider,
        providerPaymentId: card.providerPaymentId,
        method: PaymentMethod.CREDIT_CARD,
        qrCode: null,
        qrCodeBase64: null,
        checkoutUrl: card.checkoutUrl,
        expiresAt: card.expiresAt.toISOString(),
        isSandbox: this.paymentProvider.isSandbox,
      };
    });
  }
}
