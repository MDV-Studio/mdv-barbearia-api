import type { SmartPosProviderKey } from '../enums';
import type {
  CreatePosIntentInput,
  ExternalPosTerminal,
  NormalizedPosEvent,
  PosIntentResult,
} from '../interfaces';

export const POS_PROVIDER = Symbol('POS_PROVIDER');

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
