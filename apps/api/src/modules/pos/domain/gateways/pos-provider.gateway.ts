import type { SmartPosProviderKey } from '../enums';
import type {
  CreatePosIntentInput,
  ExternalPosTerminal,
  NormalizedPosEvent,
  PosIntentResult,
} from '../interfaces';

export const POS_PROVIDER = Symbol('POS_PROVIDER');

/**
 * Porta (Gateway) Cloud-to-Terminal para maquinetas Smart POS (Fase 2 - D9 / RF71 / RN29).
 *
 * No MVP, as barbearias operam com qualquer maquineta via `pos_manual` + `pos_fee_rules`.
 * Na Fase 2, basta implementar esta interface em `pos/infra/gateways/` (ex.: MercadoPagoPointGateway)
 * e conectar via OAuth2 + `externalTerminalId` sem alterar o núcleo financeiro.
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
