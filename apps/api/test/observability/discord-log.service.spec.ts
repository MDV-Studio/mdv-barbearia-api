import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ConfigService } from '@nestjs/config';
import { LogLevel } from '../../src/shared/domain/enums';
import { DiscordLogService } from '../../src/shared/infra/logging/discord-log.service';
import { StructuredLoggerService } from '../../src/shared/infra/logging/structured-logger.service';

function createConfig(values: Record<string, unknown>): ConfigService {
  return {
    get<T>(key: string, defaultValue?: T): T {
      return (key in values ? values[key] : defaultValue) as T;
    },
  } as unknown as ConfigService;
}

describe('DiscordLogService', () => {
  it('falls back to DISCORD_WEBHOOK_URL, redacts secrets, and respects minimum log level', async () => {
    const sentBodies: string[] = [];
    const originalFetch = globalThis.fetch;

    globalThis.fetch = (async (
      _input: string | URL | Request,
      init?: RequestInit,
    ) => {
      sentBodies.push(String(init?.body ?? ''));
      return new Response(null, { status: 204 });
    }) as typeof fetch;

    try {
      const config = createConfig({
        DISCORD_WEBHOOK_URL: 'https://discord.com/api/webhooks/test/fallback',
        DISCORD_LOG_LEVEL: 'warn',
        DISCORD_LOGS_ENABLED: 'true',
        NODE_ENV: 'test',
      });
      const discordLog = new DiscordLogService(config);

      assert.equal(discordLog.isConfigured(), true);
      assert.equal(discordLog.isEnabled(), true);
      assert.equal(discordLog.getConfiguredLevel(), 'warn');

      // Abaixo do nível configurado (info < warn): não deve enviar
      discordLog.enqueue({
        level: LogLevel.INFO,
        context: 'TestService',
        message: 'Ignorado pelo nível mínimo',
      });
      assert.equal(sentBodies.length, 0);

      // sendNow envia imediatamente e sanitiza campos sensíveis
      const result = await discordLog.sendNow({
        level: LogLevel.ERROR,
        category: 'http',
        context: 'AuthController',
        message: 'Falha ao autenticar',
        method: 'POST',
        path: '/api/v1/auth/login',
        statusCode: 500,
        metadata: {
          password: 'super-secret-password',
          tenantSlug: 'demo-barber',
        },
      });

      assert.equal(result.sent, true);
      assert.equal(result.statusCode, 204);
      assert.equal(sentBodies.length, 1);
      assert.equal(sentBodies[0].includes('super-secret-password'), false);
      assert.equal(sentBodies[0].includes('[REDACTED]'), true);
      assert.equal(sentBodies[0].includes('demo-barber'), true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('forwards qualifying logs from StructuredLoggerService to DiscordLogService without throwing on failures', async () => {
    const originalFetch = globalThis.fetch;
    let calls = 0;

    globalThis.fetch = (async () => {
      calls += 1;
      return new Response('Rate limited', {
        status: 429,
        headers: { 'retry-after': '1' },
      });
    }) as typeof fetch;

    try {
      const config = createConfig({
        DISCORD_LOG_WEBHOOK_URL: 'https://discord.com/api/webhooks/test/logs',
        DISCORD_LOG_LEVEL: 'info',
        DISCORD_LOGS_ENABLED: 'true',
        LOG_LEVEL: 'debug',
      });
      const discordLog = new DiscordLogService(config);
      const logger = new StructuredLoggerService(config, discordLog);

      logger.logBackend(LogLevel.INFO, 'Evento de teste', 'DemoContext', {
        tenantId: 't-1',
      });

      await new Promise((resolve) => setTimeout(resolve, 25));
      assert.equal(calls, 1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
