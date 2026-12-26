import { Injectable, Optional, type LoggerService } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LogLevel } from '../../domain/enums';
import { DiscordLogService } from './discord-log.service';
import { redactSensitiveData } from './redact-sensitive-data';

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  [LogLevel.DEBUG]: 10,
  [LogLevel.INFO]: 20,
  [LogLevel.WARN]: 30,
  [LogLevel.ERROR]: 40,
  [LogLevel.FATAL]: 50,
};

export interface StructuredLogMetadata {
  category?: 'backend' | 'http' | 'infra';
  correlationId?: string;
  tenantId?: string;
  userId?: string;
  method?: string;
  path?: string;
  statusCode?: number;
  durationMs?: number;
  ip?: string;
  userAgent?: string;
  errorCode?: string;
  stack?: string;
  [key: string]: unknown;
}

@Injectable()
export class StructuredLoggerService implements LoggerService {
  private readonly serviceName = 'mdv-barbearia-api';
  private readonly environment: string;
  private readonly minPriority: number;

  constructor(
    private readonly configService?: ConfigService,
    @Optional() private readonly discordLogService?: DiscordLogService,
  ) {
    this.environment =
      this.configService?.get<string>('NODE_ENV') ??
      process.env.NODE_ENV ??
      'development';

    const configuredLevel = (
      this.configService?.get<string>('LOG_LEVEL') ??
      process.env.LOG_LEVEL ??
      LogLevel.INFO
    ).toLowerCase() as LogLevel;

    this.minPriority =
      LOG_LEVEL_PRIORITY[configuredLevel] ?? LOG_LEVEL_PRIORITY[LogLevel.INFO];
  }

  log(message: unknown, context?: string): void {
    this.write(LogLevel.INFO, this.stringifyMessage(message), context, {
      category: 'backend',
    });
  }

  error(message: unknown, trace?: string, context?: string): void {
    this.write(LogLevel.ERROR, this.stringifyMessage(message), context, {
      category: 'backend',
      stack: trace,
    });
  }

  warn(message: unknown, context?: string): void {
    this.write(LogLevel.WARN, this.stringifyMessage(message), context, {
      category: 'backend',
    });
  }

  debug(message: unknown, context?: string): void {
    this.write(LogLevel.DEBUG, this.stringifyMessage(message), context, {
      category: 'backend',
    });
  }

  verbose(message: unknown, context?: string): void {
    this.write(LogLevel.DEBUG, this.stringifyMessage(message), context, {
      category: 'backend',
    });
  }

  fatal(message: unknown, trace?: string, context?: string): void {
    this.write(LogLevel.FATAL, this.stringifyMessage(message), context, {
      category: 'infra',
      stack: trace,
    });
  }

  logHttp(
    level: LogLevel,
    message: string,
    metadata: StructuredLogMetadata,
  ): void {
    this.write(level, message, 'HTTP', {
      ...metadata,
      category: 'http',
    });
  }

  logInfra(
    level: LogLevel,
    message: string,
    context: string,
    metadata?: StructuredLogMetadata,
  ): void {
    this.write(level, message, context, {
      ...metadata,
      category: 'infra',
    });
  }

  logBackend(
    level: LogLevel,
    message: string,
    context: string,
    metadata?: StructuredLogMetadata,
  ): void {
    this.write(level, message, context, {
      ...metadata,
      category: 'backend',
    });
  }

  private write(
    level: LogLevel,
    message: string,
    context?: string,
    metadata?: StructuredLogMetadata,
  ): void {
    if (LOG_LEVEL_PRIORITY[level] < this.minPriority) {
      return;
    }

    const sanitizedMeta = metadata
      ? (redactSensitiveData(metadata) as Record<string, unknown>)
      : {};

    const entry: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      service: this.serviceName,
      env: this.environment,
      category: sanitizedMeta.category ?? 'backend',
      context: context ?? 'Application',
      message,
      ...sanitizedMeta,
    };

    const line = `${JSON.stringify(entry)}\n`;

    if (this.discordLogService && context !== DiscordLogService.name) {
      this.discordLogService.enqueue({
        level,
        message,
        context,
        category: sanitizedMeta.category as 'backend' | 'http' | 'infra' | undefined,
        correlationId: sanitizedMeta.correlationId as string | undefined,
        tenantId: sanitizedMeta.tenantId as string | undefined,
        userId: sanitizedMeta.userId as string | undefined,
        method: sanitizedMeta.method as string | undefined,
        path: sanitizedMeta.path as string | undefined,
        statusCode: sanitizedMeta.statusCode as number | undefined,
        durationMs: sanitizedMeta.durationMs as number | undefined,
        errorCode: sanitizedMeta.errorCode as string | undefined,
        stack: sanitizedMeta.stack as string | undefined,
      });
    }

    if (level === LogLevel.ERROR || level === LogLevel.FATAL) {
      process.stderr.write(line);
      return;
    }

    process.stdout.write(line);
  }

  private stringifyMessage(message: unknown): string {
    if (typeof message === 'string') {
      return message;
    }
    if (message instanceof Error) {
      return message.message;
    }
    try {
      return JSON.stringify(redactSensitiveData(message));
    } catch {
      return String(message);
    }
  }
}
