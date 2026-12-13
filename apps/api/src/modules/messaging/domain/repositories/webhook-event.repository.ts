export const WEBHOOK_EVENT_REPOSITORY = Symbol('WEBHOOK_EVENT_REPOSITORY');

export interface WebhookEventRepository {
  tryRegister(
    provider: string,
    eventId: string,
    payload: unknown,
  ): Promise<boolean>;
  markProcessed(provider: string, eventId: string): Promise<void>;
}
