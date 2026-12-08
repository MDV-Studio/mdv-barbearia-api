import type { PaymentMethod } from '@mdv-barbearia-api/shared';

export type PosPaymentMethod = Extract<PaymentMethod, 'debit_card' | 'credit_card' | 'pix'>;

export interface CreatePosIntentInput {
  externalTerminalId: string;
  amountCents: number;
  method: PosPaymentMethod;
  installments: number;
  description: string;
  idempotencyKey: string;
  accessToken: string;
}
