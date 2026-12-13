export const WHATSAPP_INBOUND_DISPATCHER = Symbol(
  'WHATSAPP_INBOUND_DISPATCHER',
);

export interface WhatsappInboundDispatchInput {
  tenantId: string;
  phoneNumberId: string;
  waMessageId: string;
  fromPhoneE164: string;
  contactName: string | null;
  text: string | null;
  interactiveId: string | null;
  interactiveTitle: string | null;
  receivedAt: string;
}

export interface WhatsappInboundDispatcher {
  dispatch(input: WhatsappInboundDispatchInput): Promise<void>;
}
