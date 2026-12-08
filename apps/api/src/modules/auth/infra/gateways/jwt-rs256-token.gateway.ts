import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { UserRole } from '@mdv-barbearia-api/shared';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import type { AuthenticatedUser } from '../../../../shared/domain/interfaces';
import { resolveUserPermissions } from '../../../../shared/domain/security/resolve-user-permissions';
import { TokenType } from '../../domain/enums';
import { InvalidTokenError } from '../../domain/errors';
import type { TokenProvider } from '../../domain/gateways';
import type {
  SignStaffAccessTokenInput,
  SignedAccessTokenResult,
  StaffAccessTokenPayload,
} from '../../domain/interfaces';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_USER_ROLES = new Set<string>(Object.values(UserRole));

@Injectable()
export class JwtRs256TokenGateway implements TokenProvider {
  private readonly privateKey: string;
  private readonly publicKey: string;
  private readonly keyId: string;
  private readonly issuer: string;
  private readonly audience: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlDays: number;

  constructor(private readonly configService: ConfigService) {
    this.privateKey = this.decodePemKey(
      this.configService.get<string>('JWT_PRIVATE_KEY_BASE64', ''),
    );
    this.publicKey = this.decodePemKey(
      this.configService.get<string>('JWT_PUBLIC_KEY_BASE64', ''),
    );
    this.keyId = this.configService.get<string>(
      'JWT_KEY_ID',
      'mdv-barbearia-api-key-2026-01',
    );
    this.issuer = this.configService.get<string>(
      'JWT_ISSUER',
      'mdv-barbearia-api',
    );
    this.audience = this.configService.get<string>(
      'JWT_AUDIENCE',
      'mdv-barbearia-web',
    );
    this.accessTtlSeconds = this.parseTtlToSeconds(
      this.configService.get<string>('JWT_ACCESS_TTL', '15m'),
      900,
    );
    this.refreshTtlDays = Number(
      this.configService.get<number>('JWT_REFRESH_TTL_DAYS', 14),
    );
  }

  signStaffAccessToken(
    input: SignStaffAccessTokenInput,
  ): SignedAccessTokenResult {
    if (!this.privateKey) {
      throw new Error('JWT_PRIVATE_KEY_BASE64 não configurada para assinatura RS256.');
    }

    const jti = randomUUID();
    const payload: StaffAccessTokenPayload = {
      sub: input.userId,
      tenantId: input.tenantId,
      role: input.role,
      professionalId: input.professionalId,
      canRegisterPayments: input.canRegisterPayments,
      tokenType: TokenType.STAFF_ACCESS,
      jti,
    };

    const accessToken = jwt.sign(payload, this.privateKey, {
      algorithm: 'RS256',
      keyid: this.keyId,
      issuer: this.issuer,
      audience: this.audience,
      expiresIn: this.accessTtlSeconds,
    });

    return {
      accessToken,
      expiresInSeconds: this.accessTtlSeconds,
      jti,
    };
  }

  verifyStaffAccessToken(token: string): AuthenticatedUser {
    if (!this.publicKey) {
      throw new InvalidTokenError('Chave pública RS256 não configurada.');
    }

    try {
      const decoded = jwt.verify(token, this.publicKey, {
        algorithms: ['RS256'],
        issuer: this.issuer,
        audience: this.audience,
      });

      if (typeof decoded === 'string') {
        throw new InvalidTokenError();
      }

      const payload = decoded as Partial<StaffAccessTokenPayload>;

      if (
        payload.tokenType !== TokenType.STAFF_ACCESS ||
        typeof payload.sub !== 'string' ||
        typeof payload.tenantId !== 'string' ||
        typeof payload.role !== 'string' ||
        !VALID_USER_ROLES.has(payload.role)
      ) {
        throw new InvalidTokenError();
      }

      const role = payload.role as UserRole;
      const canRegisterPayments = Boolean(payload.canRegisterPayments);

      return {
        userId: payload.sub,
        tenantId: payload.tenantId,
        role,
        professionalId: payload.professionalId ?? null,
        canRegisterPayments,
        permissions: resolveUserPermissions(role, canRegisterPayments),
      };
    } catch (error) {
      if (error instanceof InvalidTokenError) {
        throw error;
      }
      throw new InvalidTokenError();
    }
  }

  generateOpaqueRefreshToken(tenantId: string): {
    rawToken: string;
    tokenHash: string;
    expiresAt: Date;
  } {
    const secret = randomBytes(48).toString('hex');
    const rawToken = `${tenantId}.${secret}`;
    const tokenHash = this.hashRefreshToken(rawToken);
    const expiresAt = new Date(
      Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000,
    );

    return { rawToken, tokenHash, expiresAt };
  }

  hashRefreshToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  extractTenantIdFromRefreshToken(rawToken: string): string | null {
    const separatorIndex = rawToken.indexOf('.');
    if (separatorIndex <= 0) {
      return null;
    }

    const candidate = rawToken.slice(0, separatorIndex);
    return UUID_REGEX.test(candidate) ? candidate : null;
  }

  private decodePemKey(rawValue: string): string {
    if (!rawValue) {
      return '';
    }
    if (rawValue.includes('-----BEGIN')) {
      return rawValue.replace(/\\n/g, '\n');
    }
    return Buffer.from(rawValue, 'base64').toString('utf8');
  }

  private parseTtlToSeconds(ttl: string, fallbackSeconds: number): number {
    const trimmed = ttl.trim();
    const match = /^(\d+)([smhd])?$/i.exec(trimmed);
    if (!match) {
      return fallbackSeconds;
    }

    const value = Number(match[1]);
    const unit = (match[2] ?? 's').toLowerCase();

    switch (unit) {
      case 'm':
        return value * 60;
      case 'h':
        return value * 3600;
      case 'd':
        return value * 86400;
      default:
        return value;
    }
  }
}
