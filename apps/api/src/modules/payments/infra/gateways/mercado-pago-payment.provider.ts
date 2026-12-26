import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';
import type {
  CardCheckoutResult,
  CreateCardCheckoutInput,
  CreatePixChargeInput,
  PaymentProvider,
  PixChargeResult,
} from '../../domain/ports';

class MercadoPagoGatewayError extends DomainError {
  constructor(message: string) {
    super(DomainErrorCode.INTERNAL_ERROR, message);
  }
}

interface MercadoPagoPaymentApiResponse {
  id: number | string;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
    };
  };
}

interface MercadoPagoPreferenceApiResponse {
  id: string;
  init_point?: string;
  sandbox_init_point?: string;
}

export class MercadoPagoPaymentProvider implements PaymentProvider {
  readonly providerKey = 'mercadopago';
  readonly isSandbox: boolean;
  private readonly baseUrl: string;

  constructor(
    private readonly accessToken: string,
    options: { sandbox?: boolean; baseUrl?: string; notificationUrl?: string } = {},
  ) {
    this.isSandbox = Boolean(options.sandbox);
    this.baseUrl = (options.baseUrl ?? 'https://api.mercadopago.com').replace(
      /\/+$/,
      '',
    );
    this.notificationUrl = options.notificationUrl ?? '';
  }

  private readonly notificationUrl: string;

  async createPixCharge(input: CreatePixChargeInput): Promise<PixChargeResult> {
    const response = await fetch(`${this.baseUrl}/v1/payments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': input.idempotencyKey,
      },
      body: JSON.stringify({
        transaction_amount: Number((input.amountCents / 100).toFixed(2)),
        description: input.description,
        payment_method_id: 'pix',
        date_of_expiration: input.expiresAt.toISOString(),
        external_reference: input.appointmentId,
        ...(this.notificationUrl
          ? { notification_url: this.notificationUrl }
          : {}),
        payer: {
          email: input.payerEmail,
          first_name: input.payerName,
        },
      }),
    });

    if (!response.ok) {
      throw new MercadoPagoGatewayError(
        `Mercado Pago Pix falhou com HTTP ${response.status}.`,
      );
    }

    const data = (await response.json()) as MercadoPagoPaymentApiResponse;
    const txData = data.point_of_interaction?.transaction_data;
    if (!txData?.qr_code) {
      throw new MercadoPagoGatewayError(
        'Mercado Pago não retornou o código Pix Copia e Cola.',
      );
    }

    return {
      provider: this.providerKey,
      providerPaymentId: String(data.id),
      qrCode: txData.qr_code,
      qrCodeBase64: txData.qr_code_base64 ?? null,
      expiresAt: input.expiresAt,
    };
  }

  async createCardCheckout(
    input: CreateCardCheckoutInput,
  ): Promise<CardCheckoutResult> {
    const response = await fetch(`${this.baseUrl}/checkout/preferences`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': input.idempotencyKey,
      },
      body: JSON.stringify({
        items: [
          {
            id: input.appointmentId,
            title: input.description,
            quantity: 1,
            currency_id: 'BRL',
            unit_price: Number((input.amountCents / 100).toFixed(2)),
          },
        ],
        payer: { email: input.payerEmail },
        external_reference: input.appointmentId,
        expiration_date_to: input.expiresAt.toISOString(),
        back_urls: {
          success: input.returnUrl,
          pending: input.returnUrl,
          failure: input.returnUrl,
        },
        auto_return: 'approved',
        ...(this.notificationUrl
          ? { notification_url: this.notificationUrl }
          : {}),
      }),
    });

    if (!response.ok) {
      throw new MercadoPagoGatewayError(
        `Mercado Pago Checkout falhou com HTTP ${response.status}.`,
      );
    }

    const data = (await response.json()) as MercadoPagoPreferenceApiResponse;
    const checkoutUrl = this.isSandbox
      ? (data.sandbox_init_point ?? data.init_point)
      : data.init_point;

    if (!checkoutUrl) {
      throw new MercadoPagoGatewayError(
        'Mercado Pago não retornou a URL de checkout.',
      );
    }

    return {
      provider: this.providerKey,
      providerPaymentId: data.id,
      checkoutUrl,
      expiresAt: input.expiresAt,
    };
  }

  async refundCharge(providerPaymentId: string): Promise<void> {
    const response = await fetch(
      `${this.baseUrl}/v1/payments/${encodeURIComponent(providerPaymentId)}/refunds`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
      },
    );

    if (!response.ok) {
      throw new MercadoPagoGatewayError(
        `Mercado Pago Estorno falhou com HTTP ${response.status}.`,
      );
    }
  }
}
