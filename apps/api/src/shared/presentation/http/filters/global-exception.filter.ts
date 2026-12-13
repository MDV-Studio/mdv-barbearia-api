import { randomUUID } from 'node:crypto';
import {
  Catch,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';
import { mapZodErrorToValidationIssues } from '../../../application/commands';
import { AlertSeverity, DomainErrorCode, LogLevel } from '../../../domain/enums';
import { DomainError } from '../../../domain/errors';
import { ALERT_NOTIFIER, type AlertNotifier } from '../../../domain/ports';
import { StructuredLoggerService } from '../../../infra/logging/structured-logger.service';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';
import { ApiErrorResponse } from '../responses';

const DOMAIN_ERROR_STATUS_MAP: Record<string, HttpStatus> = {
  [DomainErrorCode.VALIDATION_ERROR]: HttpStatus.BAD_REQUEST,
  [DomainErrorCode.UNAUTHORIZED]: HttpStatus.UNAUTHORIZED,
  [DomainErrorCode.FORBIDDEN]: HttpStatus.FORBIDDEN,
  [DomainErrorCode.RESOURCE_NOT_FOUND]: HttpStatus.NOT_FOUND,
  [DomainErrorCode.CONFLICT]: HttpStatus.CONFLICT,
  [DomainErrorCode.IDEMPOTENCY_CONFLICT]: HttpStatus.CONFLICT,
  [DomainErrorCode.SLOT_UNAVAILABLE]: HttpStatus.CONFLICT,
  [DomainErrorCode.BUSINESS_RULE_VIOLATION]: HttpStatus.UNPROCESSABLE_ENTITY,
  [DomainErrorCode.INTERNAL_ERROR]: HttpStatus.INTERNAL_SERVER_ERROR,
};

@Injectable()
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly logger: StructuredLoggerService,
    @Inject(ALERT_NOTIFIER)
    private readonly alertNotifier: AlertNotifier,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const httpContext = host.switchToHttp();
    const request = httpContext.getRequest<AuthenticatedRequest>();
    const response = httpContext.getResponse<Response>();

    const headerCorrelationId = request.headers['x-correlation-id'];
    const correlationId =
      request.correlationId ??
      (typeof headerCorrelationId === 'string' &&
      headerCorrelationId.trim().length > 0
        ? headerCorrelationId.trim()
        : `req_${randomUUID()}`);

    response.setHeader('X-Correlation-Id', correlationId);

    const errorResponse = this.buildErrorResponse(exception, correlationId);
    const isServerError = errorResponse.status >= HttpStatus.INTERNAL_SERVER_ERROR;
    const isSecurityAlert =
      exception instanceof Error &&
      exception.name === 'TokenReuseDetectedError';

    const logLevel = isServerError ? LogLevel.ERROR : LogLevel.WARN;
    const exceptionMessage =
      exception instanceof Error
        ? exception.message
        : errorResponse.error.message;
    const exceptionStack =
      exception instanceof Error ? exception.stack : undefined;

    this.logger.logHttp(
      logLevel,
      `${request.method} ${request.originalUrl} ${errorResponse.status} [${errorResponse.error.code}] ${exceptionMessage}`,
      {
        correlationId,
        method: request.method,
        path: request.originalUrl,
        statusCode: errorResponse.status,
        errorCode: errorResponse.error.code,
        tenantId: request.user?.tenantId,
        userId: request.user?.userId,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
        stack: isServerError ? exceptionStack : undefined,
      },
    );

    if (isServerError || isSecurityAlert) {
      void this.alertNotifier.notify({
        severity: isServerError
          ? AlertSeverity.CRITICAL
          : AlertSeverity.WARNING,
        title: isServerError
          ? `Erro 500 em ${request.method} ${request.originalUrl}`
          : `Alerta de Segurança: ${exception instanceof Error ? exception.name : errorResponse.error.code}`,
        message: exceptionMessage,
        fingerprint: `${errorResponse.status}:${errorResponse.error.code}:${request.method}:${request.originalUrl}:${exceptionMessage}`,
        context: GlobalExceptionFilter.name,
        correlationId,
        tenantId: request.user?.tenantId,
        userId: request.user?.userId,
        method: request.method,
        path: request.originalUrl,
        statusCode: errorResponse.status,
        errorCode: errorResponse.error.code,
        stack: isServerError ? exceptionStack : undefined,
      });
    }

    response.status(errorResponse.status).json(errorResponse);
  }

  private buildErrorResponse(
    exception: unknown,
    correlationId?: string,
  ): ApiErrorResponse {
    if (exception instanceof DomainError) {
      const status =
        DOMAIN_ERROR_STATUS_MAP[exception.code] ?? HttpStatus.UNPROCESSABLE_ENTITY;

      return new ApiErrorResponse(status, {
        code: exception.code,
        message: exception.message,
        details: exception.details ? [...exception.details] : undefined,
        correlationId,
      });
    }

    if (exception instanceof ZodError) {
      return new ApiErrorResponse(HttpStatus.BAD_REQUEST, {
        code: DomainErrorCode.VALIDATION_ERROR,
        message: 'Dados de entrada inválidos.',
        details: mapZodErrorToValidationIssues(exception),
        correlationId,
      });
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const rawResponse = exception.getResponse();
      const message = this.extractHttpExceptionMessage(rawResponse, exception.message);

      return new ApiErrorResponse(status, {
        code: HttpStatus[status] ?? DomainErrorCode.INTERNAL_ERROR,
        message,
        correlationId,
      });
    }

    return new ApiErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, {
      code: DomainErrorCode.INTERNAL_ERROR,
      message: 'Erro interno inesperado no servidor.',
      correlationId,
    });
  }

  private extractHttpExceptionMessage(
    rawResponse: string | object,
    fallback: string,
  ): string {
    if (typeof rawResponse === 'string') {
      return rawResponse;
    }
    if ('message' in rawResponse) {
      const msg = (rawResponse as { message: unknown }).message;
      if (typeof msg === 'string') {
        return msg;
      }
      if (Array.isArray(msg)) {
        return msg.map(String).join('; ');
      }
    }
    return fallback;
  }
}
