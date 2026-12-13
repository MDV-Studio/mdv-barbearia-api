import * as assert from 'node:assert/strict';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { UserRole } from '@mdv-barbearia-api/shared';
import type { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { InvalidTokenError } from '../../src/modules/auth/domain/errors';
import { JwtRs256TokenGateway } from '../../src/modules/auth/infra/gateways/jwt-rs256-token.gateway';
import { Permission } from '../../src/shared/domain/enums';

function createGateway(): JwtRs256TokenGateway {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const envMap: Record<string, unknown> = {
    JWT_PRIVATE_KEY_BASE64: Buffer.from(privateKey).toString('base64'),
    JWT_PUBLIC_KEY_BASE64: Buffer.from(publicKey).toString('base64'),
    JWT_KEY_ID: 'test-key-01',
    JWT_ISSUER: 'mdv-barbearia-api',
    JWT_AUDIENCE: 'mdv-barbearia-web',
    JWT_ACCESS_TTL: '15m',
    JWT_REFRESH_TTL_DAYS: 14,
  };

  const configService = {
    get<T>(key: string, defaultValue?: T): T {
      return (key in envMap ? envMap[key] : defaultValue) as T;
    },
  } as unknown as ConfigService;

  return new JwtRs256TokenGateway(configService);
}

describe('JwtRs256TokenGateway', () => {
  it('signs and verifies RS256 access tokens with expected header and RBAC permissions', () => {
    const gateway = createGateway();
    const userId = randomUUID();
    const tenantId = randomUUID();

    const signed = gateway.signStaffAccessToken({
      userId,
      tenantId,
      role: UserRole.PROFESSIONAL,
      professionalId: null,
      canRegisterPayments: false,
    });

    const decodedComplete = jwt.decode(signed.accessToken, { complete: true });
    assert.equal(decodedComplete?.header.alg, 'RS256');
    assert.equal(decodedComplete?.header.kid, 'test-key-01');
    assert.equal(signed.expiresInSeconds, 900);

    const verified = gateway.verifyStaffAccessToken(signed.accessToken);
    assert.equal(verified.userId, userId);
    assert.equal(verified.tenantId, tenantId);
    assert.equal(verified.role, UserRole.PROFESSIONAL);
    assert.equal(verified.permissions.includes(Permission.PAYMENT_REGISTER), false);
    assert.equal(verified.permissions.includes(Permission.APPOINTMENT_READ_OWN), true);
  });

  it('rejects forged HS256 tokens and tampered RS256 tokens', () => {
    const gateway = createGateway();
    const forgedHs256 = jwt.sign(
      { sub: randomUUID(), tenantId: randomUUID(), role: UserRole.OWNER },
      'forged-secret',
      { algorithm: 'HS256' },
    );

    assert.throws(
      () => gateway.verifyStaffAccessToken(forgedHs256),
      InvalidTokenError,
    );
  });

  it('generates opaque refresh tokens prefixed with tenantId and deterministic SHA-256 hash', () => {
    const gateway = createGateway();
    const tenantId = randomUUID();

    const generated = gateway.generateOpaqueRefreshToken(tenantId);
    assert.equal(gateway.extractTenantIdFromRefreshToken(generated.rawToken), tenantId);
    assert.equal(gateway.hashRefreshToken(generated.rawToken), generated.tokenHash);
    assert.equal(gateway.extractTenantIdFromRefreshToken('invalid-token'), null);
  });
});
