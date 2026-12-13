import { randomUUID } from 'node:crypto';
import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { tap, type Observable } from 'rxjs';
import { LogLevel } from '../../../domain/enums';
import { StructuredLoggerService } from '../../../infra/logging/structured-logger.service';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: StructuredLoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<AuthenticatedRequest>();
    const response = httpContext.getResponse<Response>();

    const incomingCorrelationId = request.headers['x-correlation-id'];
    const correlationId =
      typeof incomingCorrelationId === 'string' &&
      incomingCorrelationId.trim().length > 0
        ? incomingCorrelationId.trim()
        : `req_${randomUUID()}`;

    request.correlationId = correlationId;
    response.setHeader('X-Correlation-Id', correlationId);

    const startedAt = Date.now();

    return next.handle().pipe(
      tap(() => {
        const durationMs = Date.now() - startedAt;
        const statusCode = response.statusCode;

        this.logger.logHttp(
          statusCode >= 500
            ? LogLevel.ERROR
            : statusCode >= 400
              ? LogLevel.WARN
              : LogLevel.INFO,
          `${request.method} ${request.originalUrl} ${statusCode} ${durationMs}ms`,
          {
            correlationId,
            method: request.method,
            path: request.originalUrl,
            statusCode,
            durationMs,
            tenantId: request.user?.tenantId,
            userId: request.user?.userId,
            ip: request.ip,
            userAgent: request.headers['user-agent'],
          },
        );
      }),
    );
  }
}
