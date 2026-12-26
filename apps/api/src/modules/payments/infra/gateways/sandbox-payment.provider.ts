import { randomUUID } from 'node:crypto';
import * as QRCode from 'qrcode';
import { generateStaticPixBrCode } from '../../../pos/domain/services/pix-br-code';
import type {
  CardCheckoutResult,
  CreateCardCheckoutInput,
  CreatePixChargeInput,
  PaymentProvider,
  PixChargeResult,
} from '../../domain/ports';

export class SandboxPaymentProvider implements PaymentProvider {
  readonly providerKey = 'mercadopago_sandbox';
  readonly isSandbox = true;

  async createPixCharge(input: CreatePixChargeInput): Promise<PixChargeResult> {
    const providerPaymentId = `mp_sbx_pix_${randomUUID().slice(0, 12)}`;
    const qrCode = generateStaticPixBrCode({
      pixKey: `sandbox.${providerPaymentId}@mdvbarbearia.test`,
      beneficiaryName: 'MDV BARBEARIA',
      beneficiaryCity: 'MACEIO',
      amountCents: input.amountCents,
      txid: providerPaymentId.replace(/[^A-Za-z0-9]/g, '').slice(0, 20),
    });
    const dataUrl = await QRCode.toDataURL(qrCode, { width: 240, margin: 1 });
    const qrCodeBase64 = dataUrl.replace(/^data:image\/png;base64,/, '');

    return {
      provider: this.providerKey,
      providerPaymentId,
      qrCode,
      qrCodeBase64,
      expiresAt: input.expiresAt,
    };
  }

  async createCardCheckout(
    input: CreateCardCheckoutInput,
  ): Promise<CardCheckoutResult> {
    const providerPaymentId = `mp_sbx_card_${randomUUID().slice(0, 12)}`;
    const sep = input.returnUrl.includes('?') ? '&' : '?';
    const checkoutUrl = `${input.returnUrl}${sep}sandbox_checkout=1&provider_payment_id=${encodeURIComponent(providerPaymentId)}`;

    return Promise.resolve({
      provider: this.providerKey,
      providerPaymentId,
      checkoutUrl,
      expiresAt: input.expiresAt,
    });
  }

  async refundCharge(): Promise<void> {
    return Promise.resolve();
  }
}
