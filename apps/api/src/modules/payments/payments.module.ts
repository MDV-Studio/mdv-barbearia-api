import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CashRegisterModule } from '../cash-register/cash-register.module';
import { PosModule } from '../pos/pos.module';
import {
  AnalyzePixReceiptUseCase,
  ApproveReconciliationUseCase,
  BatchApproveReconciliationUseCase,
  CreateCounterPixUseCase,
  CreatePaymentLinkUseCase,
  FlagReconciliationUseCase,
  HandlePspWebhookUseCase,
  ImportBankStatementReconciliationUseCase,
  InitiateOnlineBookingPaymentUseCase,
  ListPendingReconciliationUseCase,
  RecordManualPaymentUseCase,
  RefundPaymentUseCase,
} from './application/use-cases';
import { PAYMENT_PROVIDER } from './domain/ports';
import { PIX_RECEIPT_EXTRACTOR } from './domain/ports/pix-receipt-extractor.port';
import { PAYMENTS_REPOSITORY } from './domain/repositories';
import { MercadoPagoPaymentProvider } from './infra/gateways/mercado-pago-payment.provider';
import { SandboxPaymentProvider } from './infra/gateways/sandbox-payment.provider';
import { PaymentsPrismaRepository } from './infra/persistence/prisma/payments.prisma.repository';
import { CompositePixReceiptExtractor } from './infra/receipts/pix-receipt-extractors';
import {
  PaymentsAdminController,
  PspWebhooksController,
} from './presentation/http/controllers/payments.controllers';

@Module({
  imports: [PosModule, CashRegisterModule],
  controllers: [PaymentsAdminController, PspWebhooksController],
  providers: [
    {
      provide: PAYMENTS_REPOSITORY,
      useClass: PaymentsPrismaRepository,
    },
    {
      provide: PAYMENT_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const provider = (
          config.get<string>('PSP_PROVIDER') ?? 'sandbox'
        ).toLowerCase();
        const accessToken =
          config.get<string>('MERCADOPAGO_ACCESS_TOKEN')?.trim() ?? '';
        if (provider === 'mercadopago' && accessToken.length > 0) {
          return new MercadoPagoPaymentProvider(accessToken, {
            sandbox: config.get<string>('MERCADOPAGO_SANDBOX') === 'true',
            notificationUrl: config.get<string>('MERCADOPAGO_NOTIFICATION_URL'),
          });
        }
        return new SandboxPaymentProvider();
      },
    },
    {
      provide: PIX_RECEIPT_EXTRACTOR,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new CompositePixReceiptExtractor(
          config.get<string>('GEMINI_API_KEY'),
          config.get<string>('GEMINI_VISION_MODEL'),
        ),
    },
    AnalyzePixReceiptUseCase,
    RecordManualPaymentUseCase,
    CreateCounterPixUseCase,
    CreatePaymentLinkUseCase,
    InitiateOnlineBookingPaymentUseCase,
    ListPendingReconciliationUseCase,
    ApproveReconciliationUseCase,
    FlagReconciliationUseCase,
    ImportBankStatementReconciliationUseCase,
    BatchApproveReconciliationUseCase,
    RefundPaymentUseCase,
    HandlePspWebhookUseCase,
  ],
  exports: [
    PAYMENTS_REPOSITORY,
    PAYMENT_PROVIDER,
    PIX_RECEIPT_EXTRACTOR,
    AnalyzePixReceiptUseCase,
    InitiateOnlineBookingPaymentUseCase,
  ],
})
export class PaymentsModule {}
