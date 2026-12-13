import * as assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { describe, it } from 'node:test';
import type { ConfigService } from '@nestjs/config';
import { MessageDeliveryStatus } from '../../src/modules/messaging/domain/enums';
import { isOptOutMessage } from '../../src/modules/messaging/domain/services/opt-out-detector';
import { MetaWhatsAppCloudGateway } from '../../src/modules/messaging/infra/gateways/meta-whatsapp-cloud.gateway';

function createGateway(secret = 'test-app-secret'): MetaWhatsAppCloudGateway {
  const values: Record<string, string> = {
    WHATSAPP_API_VERSION: 'v21.0',
    WHATSAPP_APP_SECRET: secret,
  };
  const config = {
    get<T>(key: string, defaultValue?: T): T {
      return (key in values ? values[key] : defaultValue) as T;
    },
  } as unknown as ConfigService;

  return new MetaWhatsAppCloudGateway(config);
}

describe('MetaWhatsAppCloudGateway & Opt-Out Detector', () => {
  it('verifies X-Hub-Signature-256 over rawBody using timing-safe HMAC', () => {
    const secret = 'super-meta-secret';
    const gateway = createGateway(secret);
    const rawBody = Buffer.from('{"entry":[]}', 'utf8');
    const validSig = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;

    assert.equal(
      gateway.verifyWebhookSignature({ 'x-hub-signature-256': validSig }, rawBody),
      true,
    );
    assert.equal(
      gateway.verifyWebhookSignature(
        { 'x-hub-signature-256': 'sha256=0000000000000000000000000000000000000000000000000000000000000000' },
        rawBody,
      ),
      false,
    );
  });

  it('parses inbound interactive button messages and delivery statuses', () => {
    const gateway = createGateway();
    const parsed = gateway.parseWebhookPayload({
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: '109876543210123' },
                contacts: [
                  { wa_id: '5582999990000', profile: { name: 'João' } },
                ],
                messages: [
                  {
                    id: 'wamid.123',
                    from: '5582999990000',
                    timestamp: '1796780000',
                    interactive: {
                      button_reply: { id: 'menu:book', title: 'Agendar horário' },
                    },
                  },
                ],
                statuses: [
                  {
                    id: 'wamid.out.1',
                    status: 'read',
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    assert.equal(parsed.inboundMessages.length, 1);
    assert.equal(parsed.inboundMessages[0].fromPhoneE164, '+5582999990000');
    assert.equal(parsed.inboundMessages[0].contactName, 'João');
    assert.equal(parsed.inboundMessages[0].interactiveId, 'menu:book');

    assert.equal(parsed.statusUpdates.length, 1);
    assert.equal(parsed.statusUpdates[0].waMessageId, 'wamid.out.1');
    assert.equal(parsed.statusUpdates[0].status, MessageDeliveryStatus.READ);
  });

  it('detects LGPD opt-out keywords accurately', () => {
    assert.equal(isOptOutMessage('SAIR'), true);
    assert.equal(isOptOutMessage('  parar '), true);
    assert.equal(isOptOutMessage('Cancelar mensagens'), true);
    assert.equal(isOptOutMessage('Quero agendar corte'), false);
  });
});
