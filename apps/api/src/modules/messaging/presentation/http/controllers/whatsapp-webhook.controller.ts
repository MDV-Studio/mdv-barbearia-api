import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { ForbiddenError } from '../../../../../shared/domain/errors';
import { Public } from '../../../../../shared/presentation/http/decorators';
import { HandleWhatsappWebhookUseCase } from '../../../application/use-cases';
import { WhatsappWebhookAckResponse } from '../responses';

@Controller('webhooks/whatsapp')
export class WhatsappWebhookController {
  private readonly verifyToken: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly handleWebhookUseCase: HandleWhatsappWebhookUseCase,
  ) {
    this.verifyToken = this.configService.get<string>(
      'WHATSAPP_WEBHOOK_VERIFY_TOKEN',
      '',
    );
  }

  @Public()
  @Get()
  verifyChallenge(
    @Query('hub.mode') mode: string | undefined,
    @Query('hub.verify_token') token: string | undefined,
    @Query('hub.challenge') challenge: string | undefined,
    @Res() response: Response,
  ): void {
    if (
      mode === 'subscribe' &&
      this.verifyToken &&
      token === this.verifyToken &&
      challenge
    ) {
      response.status(HttpStatus.OK).type('text/plain').send(challenge);
      return;
    }

    throw new ForbiddenError('Verificação de webhook WhatsApp inválida.');
  }

  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  async handleWebhook(
    @Req() request: RawBodyRequest<Request>,
    @Body() body: unknown,
  ): Promise<WhatsappWebhookAckResponse> {
    const rawBody =
      request.rawBody ?? Buffer.from(JSON.stringify(body ?? {}), 'utf8');
    const headers: Record<string, string | undefined> = {};

    for (const [key, value] of Object.entries(request.headers)) {
      headers[key.toLowerCase()] = Array.isArray(value) ? value[0] : value;
    }

    const result = await this.handleWebhookUseCase.execute(
      headers,
      rawBody,
      body,
    );

    return new WhatsappWebhookAckResponse({
      received: true,
      processedEvents: result.processedEvents,
    });
  }
}
