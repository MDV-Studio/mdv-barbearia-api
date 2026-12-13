import { createHmac, hkdfSync, randomInt, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { CustomerOtpCrypto } from '../../domain/gateways/customer-otp-crypto.gateway';
import type { CustomerOtpIdentity } from '../../domain/interfaces/customer-otp-identity.interface';

const CUSTOMER_OTP_TYPE = 'customer_otp';
const EXPIRES_IN_SECONDS = 30 * 60;
const claims = z.object({
  tokenType: z.literal(CUSTOMER_OTP_TYPE),
  tenantId: z.string().uuid(),
  customerId: z.string().uuid(),
  phoneE164: z.string().regex(/^\+[1-9]\d{1,14}$/),
  exp: z.number().int(),
});

@Injectable()
export class CustomerOtpCryptoGateway implements CustomerOtpCrypto {
  private readonly hashKey: Buffer;
  private readonly privateKey: string;
  private readonly publicKey: string;
  private readonly issuer: string;
  private readonly audience: string;
  private readonly keyId: string;

  constructor(config: ConfigService) {
    const secret = config.getOrThrow<string>('SECRETS_ENCRYPTION_KEY').trim();
    if (!/^[a-f0-9]{64}$/i.test(secret)) {
      throw new Error('SECRETS_ENCRYPTION_KEY deve conter 32 bytes em hexadecimal.');
    }
    this.hashKey = Buffer.from(hkdfSync('sha256', Buffer.from(secret, 'hex'), '', 'customer-otp-code/v1', 32));
    this.privateKey = this.decodePem(config.get<string>('JWT_PRIVATE_KEY_BASE64', ''));
    this.publicKey = this.decodePem(config.get<string>('JWT_PUBLIC_KEY_BASE64', ''));
    this.issuer = config.get<string>('JWT_ISSUER', 'mdv-barbearia-api');
    this.audience = config.get<string>('JWT_AUDIENCE', 'mdv-barbearia-web');
    this.keyId = config.get<string>('JWT_KEY_ID', 'mdv-barbearia-api-key-2026-01');
  }

  generateCode() {
    return randomInt(1_000_000).toString().padStart(6, '0');
  }

  hash(tenantId: string, phoneE164: string, id: string, code: string) {
    return createHmac('sha256', this.hashKey).update(`${tenantId}:${phoneE164}:${id}:${code}`).digest('hex');
  }

  matches(expected: string, actual: string) {
    const left = Buffer.from(expected, 'ascii');
    const right = Buffer.from(actual, 'ascii');
    return left.length === right.length && timingSafeEqual(left, right);
  }

  sign(identity: CustomerOtpIdentity) {
    const accessToken = jwt.sign({ ...identity, tokenType: CUSTOMER_OTP_TYPE }, this.privateKey, {
      algorithm: 'RS256',
      keyid: this.keyId,
      issuer: this.issuer,
      audience: this.audience,
      expiresIn: EXPIRES_IN_SECONDS,
    });
    return { accessToken, expiresInSeconds: EXPIRES_IN_SECONDS };
  }

  verify(authorization?: string): CustomerOtpIdentity | null {
    const token = authorization?.match(/^Bearer ([^\s]+)$/i)?.[1];
    if (!token) {
      return null;
    }
    try {
      const raw = jwt.verify(token, this.publicKey, {
        algorithms: ['RS256'], issuer: this.issuer, audience: this.audience,
      });
      const result = claims.safeParse(raw);
      if (!result.success) {
        return null;
      }
      const { tenantId, customerId, phoneE164 } = result.data;
      return { tenantId, customerId, phoneE164 };
    } catch {
      return null;
    }
  }

  private decodePem(value: string) {
    return value.includes('-----BEGIN') ? value.replace(/\\n/g, '\n') : Buffer.from(value, 'base64').toString('utf8');
  }
}
