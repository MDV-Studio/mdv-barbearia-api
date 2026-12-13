import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ConfigService } from '@nestjs/config';
import { AlertSeverity } from '../../src/shared/domain/enums';
import { DiscordWebhookAlertGateway } from '../../src/shared/infra/alerts/discord-webhook-alert.gateway';
import { redactSensitiveData } from '../../src/shared/infra/logging/redact-sensitive-data';
import { StructuredLoggerService } from '../../src/shared/infra/logging/structured-logger.service';

function createConfig(values: Record<string, unknown>): ConfigService {
  return {
    get<T>(key: string, defaultValue?: T): T {
      return (key in values ? values[key] : defaultValue) as T;
    },
  } as unknown as ConfigService;
}

describe('Observability: Redaction & DiscordWebhookAlertGateway', () => {
  it('redacts sensitive credentials recursively while preserving safe fields', () => {
    const sanitized = redactSensitiveData({
      tenantId: 'tenant-1',
      password: 'plain-password',
      authorization: 'Bearer secret-jwt',
      nested: {
        refreshToken: 'opaque-refresh',
        privateKey: 'pem-key',
        route: '/api/v1/auth/login',
      },
    }) as Record<string, unknown>;

    assert.equal(sanitized.tenantId, 'tenant-1');
    assert.equal(sanitized.password, '[REDACTED]');
    assert.equal(sanitized.authorization, '[REDACTED]');

    const nested = sanitized.nested as Record<string, unknown>;
    assert.equal(nested.refreshToken, '[REDACTED]');
    assert.equal(nested.privateKey, '[REDACTED]');
    assert.equal(nested.route, '/api/v1/auth/login');
  });

  it('builds structured Discord embed and applies cooldown deduplication per fingerprint', async () => {
    const sentRequests: Array<{ url: string; body: string }> = [];
    const originalFetch = globalThis.fetch;

    globalThis.fetch = (async (
      input: string | URL | Request,
      init?: RequestInit,
    ) => {
      sentRequests.push({
        url: String(input),
        body: String(init?.body ?? ''),
      });
      return new Response(null, { status: 204 });
    }) as typeof fetch;

    try {
      const config = createConfig({
        DISCORD_WEBHOOK_URL: 'https://discord.com/api/webhooks/test/token',
        NODE_ENV: 'production',
        DISCORD_ALERT_COOLDOWN_SECONDS: 60,
      });
      const logger = new StructuredLoggerService(config);
      const gateway = new DiscordWebhookAlertGateway(config, logger);

      const event = {
        severity: AlertSeverity.CRITICAL,
        title: 'Erro 500 em POST /api/v1/auth/login',
        message: 'Connection terminated unexpectedly',
        fingerprint: '500:INTERNAL_ERROR:POST:/api/v1/auth/login',
        correlationId: 'req_123',
        method: 'POST',
        path: '/api/v1/auth/login',
        statusCode: 500,
        errorCode: 'INTERNAL_ERROR',
        metadata: {
          password: 'do-not-leak',
          attempt: 1,
        },
      };

      await gateway.notify(event);
      await gateway.notify(event);

      assert.equal(sentRequests.length, 1);
      assert.equal(
        sentRequests[0].url,
        'https://discord.com/api/webhooks/test/token',
      );

      const parsedBody = JSON.parse(sentRequests[0].body) as {
        username: string;
        embeds: Array<{ title: string; color: number; fields: Array<{ name: string; value: string }> }>;
      };

      assert.equal(parsedBody.username, 'mdv-barbearia-api');
      assert.equal(parsedBody.embeds[0].color, 0xed4245);
      assert.equal(sentRequests[0].body.includes('do-not-leak'), false);
      assert.equal(sentRequests[0].body.includes('[REDACTED]'), true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
