import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AlertSeverity, LogLevel } from '../../domain/enums';
import type { AlertEvent } from '../../domain/interfaces';
import type { AlertNotifier } from '../../domain/ports';
import { redactSensitiveData } from '../logging/redact-sensitive-data';
import { StructuredLoggerService } from '../logging/structured-logger.service';

const SEVERITY_COLOR: Record<AlertSeverity, number> = {
  [AlertSeverity.INFO]: 0x2ecc71,
  [AlertSeverity.WARNING]: 0xf1c40f,
  [AlertSeverity.ERROR]: 0xe67e22,
  [AlertSeverity.CRITICAL]: 0xed4245,
};

const SEVERITY_LABEL: Record<AlertSeverity, string> = {
  [AlertSeverity.INFO]: 'INFO',
  [AlertSeverity.WARNING]: 'WARNING',
  [AlertSeverity.ERROR]: 'ERROR',
  [AlertSeverity.CRITICAL]: 'CRITICAL',
};

interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

@Injectable()
export class DiscordWebhookAlertGateway implements AlertNotifier {
  private readonly webhookUrl: string;
  private readonly environment: string;
  private readonly cooldownMs: number;
  private readonly lastSentByFingerprint = new Map<string, number>();

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: StructuredLoggerService,
  ) {
    this.webhookUrl = this.configService
      .get<string>('DISCORD_WEBHOOK_URL', '')
      .trim();
    this.environment = this.configService.get<string>(
      'NODE_ENV',
      'development',
    );
    const cooldownSeconds = Number(
      this.configService.get<number>('DISCORD_ALERT_COOLDOWN_SECONDS', 30),
    );
    this.cooldownMs = Math.max(0, cooldownSeconds) * 1000;
  }

  async notify(event: AlertEvent): Promise<void> {
    if (!this.webhookUrl) {
      return;
    }

    const now = Date.now();
    const lastSentAt = this.lastSentByFingerprint.get(event.fingerprint);
    if (
      this.cooldownMs > 0 &&
      lastSentAt !== undefined &&
      now - lastSentAt < this.cooldownMs
    ) {
      return;
    }

    this.lastSentByFingerprint.set(event.fingerprint, now);
    this.pruneOldFingerprints(now);

    const payload = this.buildDiscordPayload(event);

    try {
      const response = await fetch(this.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(4000),
      });

      if (!response.ok) {
        this.logger.logInfra(
          LogLevel.WARN,
          `Falha ao enviar alerta para o Discord (HTTP ${response.status}).`,
          DiscordWebhookAlertGateway.name,
          { fingerprint: event.fingerprint, statusCode: response.status },
        );
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.logInfra(
        LogLevel.WARN,
        `Erro de rede ao disparar webhook do Discord: ${errorMessage}`,
        DiscordWebhookAlertGateway.name,
        { fingerprint: event.fingerprint },
      );
    }
  }

  buildDiscordPayload(event: AlertEvent): Record<string, unknown> {
    const fields: DiscordEmbedField[] = [
      {
        name: 'Ambiente',
        value: `\`${this.environment}\``,
        inline: true,
      },
      {
        name: 'Severidade',
        value: `\`${SEVERITY_LABEL[event.severity]}\``,
        inline: true,
      },
    ];

    if (event.statusCode !== undefined) {
      fields.push({
        name: 'HTTP Status',
        value: `\`${event.statusCode}\``,
        inline: true,
      });
    }

    if (event.method || event.path) {
      fields.push({
        name: 'Endpoint',
        value: `\`${event.method ?? ''} ${event.path ?? ''}\``.trim(),
        inline: false,
      });
    }

    if (event.errorCode) {
      fields.push({
        name: 'Código',
        value: `\`${event.errorCode}\``,
        inline: true,
      });
    }

    if (event.correlationId) {
      fields.push({
        name: 'Correlation ID',
        value: `\`${event.correlationId}\``,
        inline: true,
      });
    }

    if (event.tenantId) {
      fields.push({
        name: 'Tenant ID',
        value: `\`${event.tenantId}\``,
        inline: true,
      });
    }

    if (event.userId) {
      fields.push({
        name: 'User ID',
        value: `\`${event.userId}\``,
        inline: true,
      });
    }

    if (event.metadata && Object.keys(event.metadata).length > 0) {
      const sanitized = JSON.stringify(redactSensitiveData(event.metadata));
      fields.push({
        name: 'Detalhes',
        value: `\`\`\`json\n${this.truncate(sanitized, 900)}\n\`\`\``,
        inline: false,
      });
    }

    if (event.stack) {
      fields.push({
        name: 'Stack Trace',
        value: `\`\`\`\n${this.truncate(event.stack, 900)}\n\`\`\``,
        inline: false,
      });
    }

    return {
      username: 'mdv-barbearia-api',
      embeds: [
        {
          title: `[${SEVERITY_LABEL[event.severity]}] ${this.truncate(event.title, 200)}`,
          description: this.truncate(event.message, 1500),
          color: SEVERITY_COLOR[event.severity],
          fields,
          footer: {
            text: `mdv-barbearia-api • ${event.context ?? 'GlobalExceptionFilter'}`,
          },
          timestamp: new Date().toISOString(),
        },
      ],
    };
  }

  private truncate(value: string, maxLength: number): string {
    if (value.length <= maxLength) {
      return value;
    }
    return `${value.slice(0, maxLength - 3)}...`;
  }

  private pruneOldFingerprints(now: number): void {
    if (this.lastSentByFingerprint.size <= 500) {
      return;
    }

    for (const [key, timestamp] of this.lastSentByFingerprint.entries()) {
      if (now - timestamp >= this.cooldownMs) {
        this.lastSentByFingerprint.delete(key);
      }
    }
  }
}
