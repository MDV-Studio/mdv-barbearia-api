import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BookingStatusCredential } from '../../domain/gateways/booking-status-credential.gateway';

@Injectable()
export class HmacBookingStatusCredentialGateway implements BookingStatusCredential {
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    const secret = config.getOrThrow<string>('SECRETS_ENCRYPTION_KEY').trim();
    if (!/^[a-f0-9]{64}$/i.test(secret)) {
      throw new Error('SECRETS_ENCRYPTION_KEY deve conter 32 bytes em hexadecimal.');
    }
    this.key = Buffer.from(hkdfSync('sha256', Buffer.from(secret, 'hex'), '', 'public-booking-status/v1', 32));
  }

  issue(tenantId: string, appointmentId: string) {
    return createHmac('sha256', this.key).update(`${tenantId}:${appointmentId}`).digest('base64url');
  }

  verifies(tenantId: string, appointmentId: string, authorization?: string) {
    const token = authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/i)?.[1];
    if (!token) {
      return false;
    }
    const expected = this.issue(tenantId, appointmentId);
    return timingSafeEqual(Buffer.from(token, 'ascii'), Buffer.from(expected, 'ascii'));
  }
}
