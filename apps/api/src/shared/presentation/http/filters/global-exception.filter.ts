import {
  Catch,
  HttpException,
  HttpStatus,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ZodError } from 'zod';
import { mapZodErrorToValidationIssues } from '../../../application/commands';
import { DomainErrorCode } from '../../../domain/enums';
import { DomainError } from '../../../domain/errors';
import { ApiErrorResponse } from '../responses';

const DOMAIN_ERROR_STATUS_MAP: Record<string, HttpStatus> = {
  [DomainErrorCode.VALIDATION_ERROR]: HttpStatus.BAD_REQUEST,
  [DomainErrorCode.UNAUTHORIZED]: HttpStatus.UNAUTHORIZED,
  [DomainErrorCode.FORBIDDEN]: HttpStatus.FORBIDDEN,
  [DomainErrorCode.RESOURCE_NOT_FOUND]: HttpStatus.NOT_FOUND,
  [DomainErrorCode.CONFLICT]: HttpStatus.CONFLICT,
  [DomainErrorCode.SLOT_UNAVAILABLE]: HttpStatus.CONFLICT,
  [DomainErrorCode.BUSINESS_RULE_VIOLATION]: HttpStatus.UNPROCESSABLE_ENTITY,
  [DomainErrorCode.INTERNAL_ERROR]: HttpStatus.INTERNAL_SERVER_ERROR,
};

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const httpContext = host.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const response = httpContext.getResponse<Response>();

    const correlationIdHeader = request.headers['x-correlation-id'];
    const correlationId =
      typeof correlationIdHeader === 'string' ? correlationIdHeader : undefined;

    const errorResponse = this.buildErrorResponse(exception, correlationId);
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
