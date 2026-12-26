import { UserRole } from '@mdv-barbearia-api/shared';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { Permission } from '../../../../../shared/domain/enums';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import {
  CurrentUser,
  Public,
  RequirePermissions,
  Roles,
} from '../../../../../shared/presentation/http/decorators';
import {
  ApproveReconciliationCommand,
  BatchApproveReconciliationCommand,
  FlagReconciliationCommand,
  ImportBankStatementCommand,
  RecordManualPaymentCommand,
  RefundPaymentCommand,
} from '../../../application/commands';
import {
  AnalyzePixReceiptUseCase,
  ApproveReconciliationUseCase,
  BatchApproveReconciliationUseCase,
  CreateCounterPixUseCase,
  CreatePaymentLinkUseCase,
  FlagReconciliationUseCase,
  HandlePspWebhookUseCase,
  ImportBankStatementReconciliationUseCase,
  ListPendingReconciliationUseCase,
  RecordManualPaymentUseCase,
  RefundPaymentUseCase,
} from '../../../application/use-cases';
import { z } from 'zod';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import type { PaymentRecord } from '../../../domain/entities';
import {
  BankStatementPreviewResponse,
  BatchApproveReconciliationResponse,
  CounterPixCreatedResponse,
  PaymentLinkCreatedResponse,
  PaymentMutationResponse,
  PendingReconciliationListResponse,
  PspWebhookAckResponse,
} from '../responses/payments.responses';
import type { PaymentRecordData } from '../schemas/payments-data.schema';

function serializePayment(payment: PaymentRecord): PaymentRecordData {
  return {
    id: payment.id,
    appointmentId: payment.appointmentId,
    method: payment.method,
    channel: payment.channel,
    status: payment.status,
    reconciliationStatus: payment.reconciliationStatus,
    installments: payment.installments,
    grossCents: payment.grossCents,
    pspFeeCents: payment.pspFeeCents,
    feeSource: payment.feeSource,
    platformFeeCents: payment.platformFeeCents,
    netCents: payment.netCents,
    cashTenderedCents: payment.cashTenderedCents,
    cashChangeCents: payment.cashChangeCents,
    posTerminalId: payment.posTerminalId,
    externalAccountId: payment.externalAccountId,
    cashSessionId: payment.cashSessionId,
    nsuAuthCode: payment.nsuAuthCode,
    receiptUrl: payment.receiptUrl,
    reconciliationNotes: payment.reconciliationNotes,
    paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
    createdAt: payment.createdAt.toISOString(),
  };
}

@Controller('admin')
export class PaymentsAdminController {
  constructor(
    private readonly recordManualPaymentUseCase: RecordManualPaymentUseCase,
    private readonly createCounterPixUseCase: CreateCounterPixUseCase,
    private readonly createPaymentLinkUseCase: CreatePaymentLinkUseCase,
    private readonly listPendingReconciliationUseCase: ListPendingReconciliationUseCase,
    private readonly approveReconciliationUseCase: ApproveReconciliationUseCase,
    private readonly flagReconciliationUseCase: FlagReconciliationUseCase,
    private readonly importBankStatementUseCase: ImportBankStatementReconciliationUseCase,
    private readonly batchApproveReconciliationUseCase: BatchApproveReconciliationUseCase,
    private readonly analyzePixReceiptUseCase: AnalyzePixReceiptUseCase,
    private readonly refundPaymentUseCase: RefundPaymentUseCase,
  ) {}

  @RequirePermissions(Permission.PAYMENT_REGISTER)
  @Post('appointments/:id/payments/counter-pix')
  @HttpCode(HttpStatus.CREATED)
  async createCounterPix(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) appointmentId: string,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body() body: { amountCents?: number } | undefined,
  ): Promise<CounterPixCreatedResponse> {
    const result = await this.createCounterPixUseCase.execute(
      user,
      appointmentId,
      idempotencyKey,
      typeof body?.amountCents === 'number' ? body.amountCents : undefined,
    );

    return new CounterPixCreatedResponse(result);
  }

  @RequirePermissions(Permission.PAYMENT_REGISTER)
  @Post('appointments/:id/payment-link')
  @HttpCode(HttpStatus.CREATED)
  async createPaymentLink(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) appointmentId: string,
    @Headers('idempotency-key') idempotencyKey: string,
  ): Promise<PaymentLinkCreatedResponse> {
    const result = await this.createPaymentLinkUseCase.execute(
      user,
      appointmentId,
      idempotencyKey,
    );

    return new PaymentLinkCreatedResponse(result);
  }

  @RequirePermissions(Permission.PAYMENT_REGISTER)
  @Post('appointments/:id/payments/manual')
  @HttpCode(HttpStatus.CREATED)
  async recordManual(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) appointmentId: string,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body() body: unknown,
  ): Promise<PaymentMutationResponse> {
    const command = new RecordManualPaymentCommand(body);
    const result = await this.recordManualPaymentUseCase.execute(
      user,
      appointmentId,
      idempotencyKey,
      command,
    );

    return new PaymentMutationResponse(
      {
        payment: serializePayment(result.payment),
        financial: result.financial,
      },
      'Pagamento registrado com sucesso.',
      HttpStatus.CREATED,
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.PAYMENT_RECONCILE)
  @Get('reconciliation/pending')
  async listPending(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PendingReconciliationListResponse> {
    const items = await this.listPendingReconciliationUseCase.execute(
      user.tenantId,
    );

    return new PendingReconciliationListResponse({
      items: items.map((item) => ({
        payment: serializePayment(item.payment),
        appointmentStartsAt: item.appointmentStartsAt.toISOString(),
        customerName: item.customerName,
        externalAccountLabel: item.externalAccountLabel,
      })),
      total: items.length,
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.PAYMENT_RECONCILE)
  @Post('reconciliation/:paymentId/approve')
  @HttpCode(HttpStatus.OK)
  async approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('paymentId', new ParseUUIDPipe()) paymentId: string,
    @Body() body: unknown,
  ): Promise<PaymentMutationResponse> {
    const command = new ApproveReconciliationCommand(body);
    const result = await this.approveReconciliationUseCase.execute(
      user.tenantId,
      paymentId,
      user.userId,
      command,
    );

    return new PaymentMutationResponse(
      {
        payment: serializePayment(result.payment),
        financial: result.financial,
      },
      'Pagamento conciliado com sucesso.',
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.PAYMENT_RECONCILE)
  @Post('reconciliation/:paymentId/flag')
  @HttpCode(HttpStatus.OK)
  async flag(
    @CurrentUser() user: AuthenticatedUser,
    @Param('paymentId', new ParseUUIDPipe()) paymentId: string,
    @Body() body: unknown,
  ): Promise<PaymentMutationResponse> {
    const command = new FlagReconciliationCommand(body);
    const result = await this.flagReconciliationUseCase.execute(
      user.tenantId,
      paymentId,
      user.userId,
      command,
    );

    return new PaymentMutationResponse(
      {
        payment: serializePayment(result.payment),
        financial: result.financial,
      },
      'Divergência registrada no pagamento.',
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.PAYMENT_RECONCILE)
  @Post('reconciliation/import-statement')
  @HttpCode(HttpStatus.OK)
  async importStatement(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<BankStatementPreviewResponse> {
    const command = new ImportBankStatementCommand(body);
    const preview = await this.importBankStatementUseCase.execute(
      user.tenantId,
      command,
    );

    return new BankStatementPreviewResponse({
      parsedTransactionsCount: preview.parsedTransactionsCount,
      pendingPaymentsCount: preview.pendingPaymentsCount,
      unmatchedPendingCount: preview.unmatchedPendingCount,
      matched: preview.matched.map((m) => ({
        ...m,
        transaction: { ...m.transaction },
      })),
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.PAYMENT_RECONCILE)
  @Post('reconciliation/batch-approve')
  @HttpCode(HttpStatus.OK)
  async batchApprove(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<BatchApproveReconciliationResponse> {
    const command = new BatchApproveReconciliationCommand(body);
    const result = await this.batchApproveReconciliationUseCase.execute(
      user.tenantId,
      user.userId,
      command,
    );

    return new BatchApproveReconciliationResponse({
      approvedCount: result.approvedCount,
      approvedPaymentIds: [...result.approvedPaymentIds],
    });
  }

  @Roles(UserRole.OWNER, UserRole.RECEPTION)
  @Post('reconciliation/analyze-receipt')
  @HttpCode(HttpStatus.OK)
  async analyzeReceipt(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ) {
    const schema = z.object({
      imageBase64: z.string().min(4),
      mimeType: z.string().min(3).default('image/jpeg'),
      caption: z.string().max(500).nullable().optional(),
      source: z.enum(['whatsapp', 'manual_upload']).optional().default('whatsapp'),
    });
    const parsed = schema.parse(body ?? {});
    const result = await this.analyzePixReceiptUseCase.execute({
      tenantId: user.tenantId,
      imageBase64: parsed.imageBase64,
      mimeType: parsed.mimeType,
      caption: parsed.caption ?? null,
      source: parsed.source,
    });

    return new ApiSuccessResponse(
      result,
      result.matched
        ? 'Comprovante analisado e vinculado ao Pix pendente para confirmação.'
        : 'Comprovante analisado, mas nenhum Pix pendente correspondente foi encontrado.',
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.PAYMENT_REFUND)
  @Post('payments/:paymentId/refund')
  @HttpCode(HttpStatus.OK)
  async refund(
    @CurrentUser() user: AuthenticatedUser,
    @Param('paymentId', new ParseUUIDPipe()) paymentId: string,
    @Body() body: unknown,
  ): Promise<PaymentMutationResponse> {
    const command = new RefundPaymentCommand(body);
    const result = await this.refundPaymentUseCase.execute(
      user.tenantId,
      paymentId,
      user.userId,
      command,
    );

    return new PaymentMutationResponse(
      {
        payment: serializePayment(result.payment),
        financial: result.financial,
      },
      'Estorno registrado com sucesso.',
    );
  }
}

@Public()
@Controller('webhooks/psp')
export class PspWebhooksController {
  constructor(
    private readonly handlePspWebhookUseCase: HandlePspWebhookUseCase,
  ) {}

  @Post(':provider')
  @HttpCode(HttpStatus.OK)
  async receive(
    @Param('provider') provider: string,
    @Headers('x-psp-signature') signatureHeader: string | undefined,
    @Req() request: RawBodyRequest<Request>,
    @Body() body: unknown,
  ): Promise<PspWebhookAckResponse> {
    const rawBody =
      request.rawBody ?? Buffer.from(JSON.stringify(body ?? {}), 'utf8');
    const result = await this.handlePspWebhookUseCase.execute({
      provider,
      rawBody,
      signatureHeader,
      body,
    });

    return new PspWebhookAckResponse(result);
  }
}
