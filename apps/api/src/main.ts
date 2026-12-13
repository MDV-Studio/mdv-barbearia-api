import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import * as cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { AlertSeverity, LogLevel } from './shared/domain/enums';
import { ALERT_NOTIFIER, type AlertNotifier } from './shared/domain/ports';
import { StructuredLoggerService } from './shared/infra/logging/structured-logger.service';
import { buildCorsOptions } from './shared/presentation/http/config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
    bufferLogs: true,
  });

  const logger = app.get(StructuredLoggerService);
  const alertNotifier = app.get<AlertNotifier>(ALERT_NOTIFIER);
  const configService = app.get(ConfigService);

  app.useLogger(logger);
  app.enableShutdownHooks();
  app.setGlobalPrefix('api/v1');
  app.enableCors(buildCorsOptions(configService.get<string>('CORS_ORIGINS')));
  app.use(cookieParser());

  process.on('unhandledRejection', (reason: unknown) => {
    const error = reason instanceof Error ? reason : new Error(String(reason));
    logger.logInfra(
      LogLevel.FATAL,
      `Unhandled Promise Rejection: ${error.message}`,
      'Process',
      { stack: error.stack },
    );

    void alertNotifier.notify({
      severity: AlertSeverity.CRITICAL,
      title: 'Unhandled Promise Rejection no servidor',
      message: error.message,
      fingerprint: `process:unhandledRejection:${error.message}`,
      context: 'Process',
      stack: error.stack,
    });
  });

  process.on('uncaughtException', (error: Error) => {
    logger.logInfra(
      LogLevel.FATAL,
      `Uncaught Exception: ${error.message}`,
      'Process',
      { stack: error.stack },
    );

    void alertNotifier
      .notify({
        severity: AlertSeverity.CRITICAL,
        title: 'Uncaught Exception — Falha Crítica de Processo',
        message: error.message,
        fingerprint: `process:uncaughtException:${error.message}`,
        context: 'Process',
        stack: error.stack,
      })
      .finally(() => {
        process.exit(1);
      });
  });

  const port = Number(configService.get<string>('API_PORT') ?? 3001);
  await app.listen(port);

  logger.logInfra(
    LogLevel.INFO,
    `Servidor HTTP iniciado na porta ${port} (/api/v1).`,
    'Bootstrap',
    {
      port,
      nodeVersion: process.version,
      pid: process.pid,
    },
  );
}

void bootstrap();
