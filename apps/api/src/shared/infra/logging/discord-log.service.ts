import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LogLevel } from '../../domain/enums';
import { redactSensitiveData } from './redact-sensitive-data';

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  [LogLevel.DEBUG]: 10,
  [LogLevel.INFO]: 20,
  [LogLevel.WARN]: 30,
  [LogLevel.ERROR]: 40,
  [LogLevel.FATAL]: 50,
};

const LEVEL_COLOR: Record<LogLevel, number> = {
  [LogLevel.DEBUG]: 0x95a5a6,
  [LogLevel.INFO]: 0x3498db,
  [LogLevel.WARN]: 0xf1c40f,
  [LogLevel.ERROR]: 0xe67e22,
  [LogLevel.FATAL]: 0xed4245,
};

const LEVEL_EMOJI: Record<LogLevel, string> = {
  [LogLevel.DEBUG]: '🔍',
  [LogLevel.INFO]: '📘',
  [LogLevel.WARN]: '⚠️',
  [LogLevel.ERROR]: '🟠',
  [LogLevel.FATAL]: '🚨',
};

export interface DiscordLogEntry {
  level: LogLevel;
  message: string;
  context?: string;
  category?: 'backend' | 'http' | 'infra';
  correlationId?: string;
  tenantId?: string;
  userId?: string;
  method?: string;
  path?: string;
  statusCode?: number;
  durationMs?: number;
  errorCode?: string;
  stack?: string;
  metadata?: Record<string, unknown>;
}

export interface DiscordSendResult {
  sent: boolean;
  statusCode?: number;
  reason?: string;
}

@Injectable()
export class DiscordLogService {
  private readonly serviceName = 'mdv-barbearia-api';
  private readonly webhookUrl: string;
  private readonly environment: string;
  private readonly enabled: boolean;
  private readonly minPriority: number;
  private readonly queue: DiscordLogEntry[] = [];
  private flushing = false;
  private nextAllowedAt = 0;

  constructor(private readonly configService?: ConfigService) {
    const logWebhook = (
      this.configService?.get<string>('DISCORD_LOG_WEBHOOK_URL') ??
      process.env.DISCORD_LOG_WEBHOOK_URL ??
      ''
    ).trim();

    const fallbackWebhook = (
      this.configService?.get<string>('DISCORD_WEBHOOK_URL') ??
      process.env.DISCORD_WEBHOOK_URL ??
      ''
    ).trim();

    this.webhookUrl = logWebhook || fallbackWebhook;
    this.environment =
      this.configService?.get<string>('NODE_ENV') ??
      process.env.NODE_ENV ??
      'development';

    const rawEnabled =
      this.configService?.get<string | boolean>('DISCORD_LOGS_ENABLED') ??
      process.env.DISCORD_LOGS_ENABLED ??
      'true';
    this.enabled =
      String(rawEnabled).toLowerCase() !== 'false' &&
      Boolean(this.webhookUrl);

    const configuredLevel = (
      this.configService?.get<string>('DISCORD_LOG_LEVEL') ??
      process.env.DISCORD_LOG_LEVEL ??
      LogLevel.WARN
    )
      .trim()
      .toLowerCase();

    this.minPriority =
      configuredLevel === 'off'
        ? Number.POSITIVE_INFINITY
        : (LOG_LEVEL_PRIORITY[configuredLevel as LogLevel] ??
          LOG_LEVEL_PRIORITY[LogLevel.WARN]);
  }

  isConfigured(): boolean {
    return Boolean(this.webhookUrl);
  }

  isEnabled(): boolean {
    return this.enabled && this.minPriority !== Number.POSITIVE_INFINITY;
  }

  getConfiguredLevel(): string {
    if (this.minPriority === Number.POSITIVE_INFINITY) return 'off';
    const match = Object.entries(LOG_LEVEL_PRIORITY).find(
      ([, priority]) => priority === this.minPriority,
    );
    return match ? match[0] : LogLevel.WARN;
  }

  /**
   * Enfileira um log para envio assíncrono não-bloqueante ao Discord.
   * Nunca lança exceção nem atrasa o ciclo de vida da requisição HTTP.
   */
  enqueue(entry: DiscordLogEntry): void {
    if (!this.isEnabled()) {
      return;
    }
    if (LOG_LEVEL_PRIORITY[entry.level] < this.minPriority) {
      return;
    }
    if (this.queue.length >= 100) {
      this.queue.shift();
    }
    this.queue.push(entry);
    void this.flushQueue();
  }

  /**
   * Envia um log diretamente ao Discord (útil para testes/diagnóstico) e retorna o resultado HTTP.
   */
  async sendNow(entry: DiscordLogEntry): Promise<DiscordSendResult> {
    if (!this.webhookUrl) {
      return {
        sent: false,
        reason: 'DISCORD_LOG_WEBHOOK_URL / DISCORD_WEBHOOK_URL não configurado no .env.',
      };
    }

    const payload = this.buildPayload(entry);

    try {
      const response = await fetch(this.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });

      if (response.status === 429) {
        const retryHeader = Number(response.headers.get('retry-after') ?? 2);
        const delayMs = Number.isFinite(retryHeader)
          ? Math.max(1000, retryHeader * 1000)
          : 2000;
        this.nextAllowedAt = Date.now() + delayMs;
        return {
          sent: false,
          statusCode: 429,
          reason: `Rate limit do Discord atingido (aguardar ${Math.round(delayMs / 1000)}s).`,
        };
      }

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        return {
          sent: false,
          statusCode: response.status,
          reason: `Discord retornou HTTP ${response.status}: ${this.truncate(text, 200)}`,
        };
      }

      return { sent: true, statusCode: response.status };
    } catch (error) {
      return {
        sent: false,
        reason:
          error instanceof Error
            ? `Erro de rede ao enviar log ao Discord: ${error.message}`
            : 'Erro de rede desconhecido ao enviar log ao Discord.',
      };
    }
  }

  buildPayload(entry: DiscordLogEntry): Record<string, unknown> {
    const emoji = LEVEL_EMOJI[entry.level] ?? '📋';
    const fields: Array<{ name: string; value: string; inline?: boolean }> = [
      { name: 'Ambiente', value: `\`${this.environment}\``, inline: true },
      { name: 'Nível', value: `\`${entry.level.toUpperCase()}\``, inline: true },
      {
        name: 'Categoria',
        value: `\`${entry.category ?? 'backend'}\``,
        inline: true,
      },
    ];

    if (entry.statusCode !== undefined) {
      fields.push({
        name: 'HTTP Status',
        value: `\`${entry.statusCode}\``,
        inline: true,
      });
    }

    if (entry.durationMs !== undefined) {
      fields.push({
        name: 'Latência',
        value: `\`${entry.durationMs}ms\``,
        inline: true,
      });
    }

    if (entry.errorCode) {
      fields.push({
        name: 'Código',
        value: `\`${entry.errorCode}\``,
        inline: true,
      });
    }

    if (entry.method || entry.path) {
      fields.push({
        name: 'Endpoint',
        value: `\`${entry.method ?? ''} ${entry.path ?? ''}\``.trim(),
        inline: false,
      });
    }

    if (entry.correlationId) {
      fields.push({
        name: 'Correlation ID',
        value: `\`${entry.correlationId}\``,
        inline: true,
      });
    }

    if (entry.tenantId) {
      fields.push({
        name: 'Tenant ID',
        value: `\`${entry.tenantId}\``,
        inline: true,
      });
    }

    if (entry.userId) {
      fields.push({
        name: 'User ID',
        value: `\`${entry.userId}\``,
        inline: true,
      });
    }

    if (entry.metadata && Object.keys(entry.metadata).length > 0) {
      const sanitized = redactSensitiveData(entry.metadata);
      const json = JSON.stringify(sanitized, null, 2);
      fields.push({
        name: 'Contexto',
        value: `\`\`\`json\n${this.truncate(json, 900)}\n\`\`\``,
        inline: false,
      });
    }

    if (entry.stack) {
      fields.push({
        name: 'Stack Trace',
        value: `\`\`\`\n${this.truncate(entry.stack, 900)}\n\`\`\``,
        inline: false,
      });
    }

    return {
      username: 'MDV Barbearia Logs',
      embeds: [
        {
          title: `${emoji} [${entry.level.toUpperCase()}] ${this.truncate(entry.context ?? 'Application', 120)}`,
          description: this.truncate(entry.message, 1500),
          color: LEVEL_COLOR[entry.level] ?? 0x3498db,
          fields,
          footer: {
            text: `${this.serviceName} • ${entry.context ?? 'Application'}`,
          },
          timestamp: new Date().toISOString(),
        },
      ],
    };
  }

  private async flushQueue(): Promise<void> {
    if (this.flushing) {
      return;
    }
    this.flushing = true;

    try {
      while (this.queue.length > 0) {
        const waitMs = this.nextAllowedAt - Date.now();
        if (waitMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        }

        const next = this.queue.shift();
        if (!next) continue;

        const result = await this.sendNow(next);
        if (!result.sent && result.reason) {
          process.stderr.write(
            `${JSON.stringify({
              timestamp: new Date().toISOString(),
              level: LogLevel.WARN,
              service: this.serviceName,
              category: 'infra',
              context: DiscordLogService.name,
              message: result.reason,
            })}\n`,
          );
        }
      }
    } finally {
      this.flushing = false;
    }
  }

  private truncate(value: string, maxLength: number): string {
    if (value.length <= maxLength) return value;
    return `${value.slice(0, maxLength - 3)}...`;
  }
}
