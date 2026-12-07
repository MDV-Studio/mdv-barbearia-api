import type { PaymentMethod } from '@barber-saas/shared';

export type SmartPosProviderKey = 'mercadopago_point' | 'stone_connect' | 'pagbank_connect';

export interface ExternalPosTerminal {
  externalTerminalId: string;
  serialNumber?: string;
  model?: string;
  operatingMode?: 'PDV' | 'STANDALONE';
}

export interface CreatePosIntentInput {
  externalTerminalId: string;
  amountCents: number;
  method: Extract<PaymentMethod, 'debit_card' | 'credit_card' | 'pix'>;
  installments: number;
  description: string;
  idempotencyKey: string;
  accessToken: string;
}

export interface PosIntentResult {
  providerIntentId: string;
  status: 'sent_to_terminal' | 'processing';
  expiresAt: Date;
}

export interface NormalizedPosEvent {
  eventId: string;
  providerIntentId: string;
  providerPaymentId?: string;
  status: 'approved' | 'declined' | 'cancelled' | 'timed_out';
  grossCents?: number;
  pspFeeCents?: number;
  nsuAuthCode?: string;
  occurredAt: Date;
}

/**
 * Contrato Cloud-to-Terminal para maquinetas Smart POS (Fase 2 - D9 / RF71 / RN29).
 *
 * No MVP, as barbearias operam com qualquer maquineta via `pos_manual` + `pos_fee_rules`.
 * Na Fase 2, basta implementar esta interface (ex.: MercadoPagoPointProvider) e conectar
 * via OAuth2 + `externalTerminalId` sem alterar o núcleo financeiro.
 */
export interface PosProvider {
  readonly providerKey: SmartPosProviderKey;
  listTerminals(accessToken: string): Promise<ExternalPosTerminal[]>;
  createPaymentIntent(input: CreatePosIntentInput): Promise<PosIntentResult>;
  cancelPaymentIntent(
    externalTerminalId: string,
    providerIntentId: string,
    accessToken: string,
  ): Promise<void>;
  verifyWebhookSignature(headers: Record<string, string | undefined>, rawBody: Buffer): boolean;
  parseWebhookEvent(payload: unknown): NormalizedPosEvent;
}
