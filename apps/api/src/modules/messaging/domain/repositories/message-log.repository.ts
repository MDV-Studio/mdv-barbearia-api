import type {
  MessageDeliveryStatus,
  MessageDirection,
  MessageType,
} from '../enums';

export const MESSAGE_LOG_REPOSITORY = Symbol('MESSAGE_LOG_REPOSITORY');

export interface CreateMessageLogInput {
  tenantId: string;
  customerId?: string | null;
  appointmentId?: string | null;
  direction: MessageDirection;
  messageType: MessageType;
  templateName?: string | null;
  phoneE164: string;
  waMessageId?: string | null;
  status: MessageDeliveryStatus;
  errorCode?: string | null;
  idempotencyKey: string;
}

export interface MessageLogRepository {
  record(input: CreateMessageLogInput): Promise<void>;
  updateDeliveryStatus(
    waMessageId: string,
    status: MessageDeliveryStatus,
    errorCode?: string | null,
  ): Promise<void>;
  countRecentFailures(tenantId: string, since: Date): Promise<number>;
  countApprovedTemplates(tenantId: string): Promise<number>;
}
