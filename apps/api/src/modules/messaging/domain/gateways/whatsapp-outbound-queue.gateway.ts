import type {
  InteractiveButtonOption,
  InteractiveListSection,
} from '../interfaces';

export const WHATSAPP_OUTBOUND_QUEUE = Symbol('WHATSAPP_OUTBOUND_QUEUE');

export type WhatsappOutboundJobPayload =
  | {
      kind: 'template';
      tenantId: string;
      phoneE164: string;
      templateName: string;
      variables: string[];
      idempotencyKey: string;
      appointmentId?: string;
      customerId?: string;
      bypassOptIn?: boolean;
      otp?: { encryptedCode: string; expiresAt: string };
    }
  | {
      kind: 'text';
      tenantId: string;
      phoneE164: string;
      body: string;
      idempotencyKey: string;
      appointmentId?: string;
      customerId?: string;
    }
  | {
      kind: 'buttons';
      tenantId: string;
      phoneE164: string;
      body: string;
      footer?: string;
      buttons: readonly InteractiveButtonOption[];
      idempotencyKey: string;
    }
  | {
      kind: 'list';
      tenantId: string;
      phoneE164: string;
      body: string;
      buttonText: string;
      footer?: string;
      sections: readonly InteractiveListSection[];
      idempotencyKey: string;
    };

export interface WhatsappOutboundQueueGateway {
  enqueue(payload: WhatsappOutboundJobPayload): Promise<{ jobId: string }>;
  scheduleBookingReminders(input: {
    tenantId: string;
    appointmentId: string;
    customerId?: string;
    phoneE164: string;
    customerName: string;
    tenantName: string;
    professionalName: string;
    tenantAddress: string;
    manageUrl: string;
    startsAt: Date;
    localDateTimeLabel: string;
    localTimeLabel: string;
  }): Promise<void>;
  cancelBookingReminders(appointmentId: string): Promise<void>;
  rescheduleBookingReminders(appointmentId: string, startsAt: Date, timezone: string): Promise<void>;
}
