import * as assert from 'node:assert/strict';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { UserRole } from '@mdv-barbearia-api/shared';
import type { ConfigService } from '@nestjs/config';
import {
  AcceptUserInviteCommand,
  CreateUserInviteCommand,
  LoginCommand,
  RefreshSessionCommand,
  RegisterTenantCommand,
} from '../../src/modules/auth/application/commands';
import {
  AcceptUserInviteUseCase,
  CreateUserInviteUseCase,
  LoginUseCase,
  RefreshSessionUseCase,
  RegisterTenantUseCase,
} from '../../src/modules/auth/application/use-cases';
import {
  AuthUser,
  RefreshToken,
  UserInvite,
} from '../../src/modules/auth/domain/entities';
import {
  InvalidCredentialsError,
  InvalidInviteError,
  TenantSlugAlreadyExistsError,
  TokenReuseDetectedError,
} from '../../src/modules/auth/domain/errors';
import { CommandValidationError } from '../../src/shared/domain/errors';
import type { PasswordHasher } from '../../src/modules/auth/domain/gateways';
import type {
  AuthUserRepository,
  CreateInvitedUserInput,
  CreateRefreshTokenInput,
  CreateTenantWithOwnerInput,
  CreateUserInviteInput,
  RefreshTokenRepository,
  UserInviteRepository,
} from '../../src/modules/auth/domain/repositories';
import { JwtRs256TokenGateway } from '../../src/modules/auth/infra/gateways/jwt-rs256-token.gateway';
import type { AuditLogEntry } from '../../src/shared/domain/interfaces';
import type { AuditLogger, UnitOfWork } from '../../src/shared/domain/ports';

function createTestHarness() {
  const tenantsBySlug = new Map<string, string>();
  const users: AuthUser[] = [];
  const refreshTokens: RefreshToken[] = [];
  const invites: UserInvite[] = [];
  const auditLogs: AuditLogEntry[] = [];
  const rlsTenantTransactions: string[] = [];

  const unitOfWork: UnitOfWork = {
    async runInTenantTransaction(tenantId, work) {
      rlsTenantTransactions.push(tenantId);
      return work();
    },
    async runInTransaction(work) {
      return work();
    },
  };

  const auditLogger: AuditLogger = {
    async record(entry) {
      auditLogs.push(entry);
    },
  };

  const passwordHasher: PasswordHasher = {
    async hash(plain) {
      return `hashed:${plain}`;
    },
    async verify(hash, plain) {
      return hash === `hashed:${plain}`;
    },
  };

  const authUserRepository: AuthUserRepository = {
    async findTenantIdBySlug(slug) {
      return tenantsBySlug.get(slug) ?? null;
    },
    async findByEmail(tenantId, email) {
      return users.find((u) => u.tenantId === tenantId && u.email === email) ?? null;
    },
    async findById(tenantId, userId) {
      return users.find((u) => u.tenantId === tenantId && u.id === userId) ?? null;
    },
    async createTenantWithOwner(input: CreateTenantWithOwnerInput) {
      tenantsBySlug.set(input.slug, input.tenantId);
      const owner = new AuthUser({
        id: randomUUID(),
        tenantId: input.tenantId,
        email: input.ownerEmail,
        passwordHash: input.passwordHash,
        role: UserRole.OWNER,
        professionalId: null,
        canRegisterPayments: true,
        active: true,
      });
      users.push(owner);
      return owner;
    },
    async createInvitedUser(input: CreateInvitedUserInput) {
      const created = new AuthUser({
        id: randomUUID(),
        tenantId: input.tenantId,
        email: input.email,
        passwordHash: input.passwordHash,
        role: input.role,
        professionalId: input.professionalId,
        canRegisterPayments: input.canRegisterPayments,
        active: true,
      });
      users.push(created);
      return created;
    },
  };

  const refreshTokenRepository: RefreshTokenRepository = {
    async create(input: CreateRefreshTokenInput) {
      const token = new RefreshToken({
        ...input,
        revokedAt: null,
        replacedById: null,
        userAgent: input.userAgent ?? null,
        ipAddress: input.ipAddress ?? null,
        createdAt: new Date(),
      });
      refreshTokens.push(token);
      return token;
    },
    async findByTokenHash(tokenHash) {
      return refreshTokens.find((t) => t.tokenHash === tokenHash) ?? null;
    },
    async revokeById(id, replacedById) {
      const index = refreshTokens.findIndex((t) => t.id === id);
      if (index >= 0) {
        const current = refreshTokens[index];
        refreshTokens[index] = new RefreshToken({
          ...current,
          revokedAt: new Date(),
          replacedById: replacedById ?? null,
        });
      }
    },
    async revokeFamily(familyId) {
      for (let i = 0; i < refreshTokens.length; i += 1) {
        if (refreshTokens[i].familyId === familyId && !refreshTokens[i].isRevoked()) {
          refreshTokens[i] = new RefreshToken({
            ...refreshTokens[i],
            revokedAt: new Date(),
          });
        }
      }
    },
  };

  const userInviteRepository: UserInviteRepository = {
    async create(input: CreateUserInviteInput) {
      const invite = new UserInvite({
        ...input,
        acceptedAt: null,
        createdAt: new Date(),
      });
      invites.push(invite);
      return invite;
    },
    async findByTokenHash(tokenHash) {
      return invites.find((i) => i.tokenHash === tokenHash) ?? null;
    },
    async markAsAccepted(id) {
      const index = invites.findIndex((i) => i.id === id);
      if (index >= 0) {
        invites[index] = new UserInvite({
          ...invites[index],
          acceptedAt: new Date(),
        });
      }
    },
  };

  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const envMap: Record<string, unknown> = {
    JWT_PRIVATE_KEY_BASE64: Buffer.from(privateKey).toString('base64'),
    JWT_PUBLIC_KEY_BASE64: Buffer.from(publicKey).toString('base64'),
    JWT_KEY_ID: 'unit-key-01',
    JWT_ISSUER: 'mdv-barbearia-api',
    JWT_AUDIENCE: 'mdv-barbearia-web',
    JWT_ACCESS_TTL: '15m',
    JWT_REFRESH_TTL_DAYS: 14,
  };

  const tokenProvider = new JwtRs256TokenGateway({
    get<T>(key: string, defaultValue?: T): T {
      return (key in envMap ? envMap[key] : defaultValue) as T;
    },
  } as unknown as ConfigService);

  return {
    refreshTokens,
    auditLogs,
    rlsTenantTransactions,
    registerTenantUseCase: new RegisterTenantUseCase(
      unitOfWork,
      authUserRepository,
      refreshTokenRepository,
      passwordHasher,
      tokenProvider,
    ),
    loginUseCase: new LoginUseCase(
      unitOfWork,
      authUserRepository,
      refreshTokenRepository,
      passwordHasher,
      tokenProvider,
    ),
    refreshSessionUseCase: new RefreshSessionUseCase(
      unitOfWork,
      authUserRepository,
      refreshTokenRepository,
      tokenProvider,
    ),
    createUserInviteUseCase: new CreateUserInviteUseCase(
      unitOfWork,
      authUserRepository,
      userInviteRepository,
      tokenProvider,
      auditLogger,
    ),
    acceptUserInviteUseCase: new AcceptUserInviteUseCase(
      unitOfWork,
      authUserRepository,
      userInviteRepository,
      refreshTokenRepository,
      passwordHasher,
      tokenProvider,
    ),
  };
}

describe('Auth Use Cases (RF01-RF04)', () => {
  it('registers tenant with owner, blocks duplicate slug, and authenticates with login', async () => {
    const harness = createTestHarness();

    const session = await harness.registerTenantUseCase.execute(
      new RegisterTenantCommand({
        tenantName: 'Barbearia MDV',
        slug: 'barbearia-mdv',
        ownerEmail: 'dono@mdv.com',
        password: 'Password@123',
      }),
    );

    assert.equal(session.user.role, UserRole.OWNER);
    assert.equal(harness.rlsTenantTransactions.includes(session.user.tenantId), true);

    await assert.rejects(
      () =>
        harness.registerTenantUseCase.execute(
          new RegisterTenantCommand({
            tenantName: 'Outra',
            slug: 'barbearia-mdv',
            ownerEmail: 'outro@mdv.com',
            password: 'Password@123',
          }),
        ),
      TenantSlugAlreadyExistsError,
    );

    const loggedIn = await harness.loginUseCase.execute(
      new LoginCommand({
        tenantSlug: 'barbearia-mdv',
        email: 'dono@mdv.com',
        password: 'Password@123',
      }),
    );
    assert.equal(loggedIn.user.id, session.user.id);

    await assert.rejects(
      () =>
        harness.loginUseCase.execute(
          new LoginCommand({
            tenantSlug: 'barbearia-mdv',
            email: 'dono@mdv.com',
            password: 'WrongPassword',
          }),
        ),
      InvalidCredentialsError,
    );
  });

  it('rotates refresh token and revokes entire session family on token reuse', async () => {
    const harness = createTestHarness();

    const initial = await harness.registerTenantUseCase.execute(
      new RegisterTenantCommand({
        tenantName: 'Barbearia MDV',
        slug: 'barbearia-mdv',
        ownerEmail: 'dono@mdv.com',
        password: 'Password@123',
      }),
    );

    const rotated = await harness.refreshSessionUseCase.execute(
      new RefreshSessionCommand({ refreshToken: initial.refreshToken }),
    );
    assert.notEqual(rotated.refreshToken, initial.refreshToken);

    await assert.rejects(
      () =>
        harness.refreshSessionUseCase.execute(
          new RefreshSessionCommand({ refreshToken: initial.refreshToken }),
        ),
      TokenReuseDetectedError,
    );

    assert.equal(
      harness.refreshTokens.every((token) => token.isRevoked()),
      true,
    );
  });

  it('creates audited team invite and accepts it once with restricted RBAC role', async () => {
    const harness = createTestHarness();

    const ownerSession = await harness.registerTenantUseCase.execute(
      new RegisterTenantCommand({
        tenantName: 'Barbearia MDV',
        slug: 'barbearia-mdv',
        ownerEmail: 'dono@mdv.com',
        password: 'Password@123',
      }),
    );

    const invite = await harness.createUserInviteUseCase.execute(
      ownerSession.user.tenantId,
      ownerSession.user.id,
      new CreateUserInviteCommand({
        email: 'barbeiro@mdv.com',
        role: UserRole.PROFESSIONAL,
        canRegisterPayments: false,
      }),
    );

    assert.equal(harness.auditLogs.length, 1);
    assert.equal(harness.auditLogs[0].action, 'USER_INVITE_CREATED');

    const staffSession = await harness.acceptUserInviteUseCase.execute(
      new AcceptUserInviteCommand({
        inviteToken: invite.inviteToken,
        password: 'BarberPassword@123',
      }),
    );

    assert.equal(staffSession.user.role, UserRole.PROFESSIONAL);
    assert.equal(staffSession.user.canRegisterPayments, false);

    await assert.rejects(
      () =>
        harness.acceptUserInviteUseCase.execute(
          new AcceptUserInviteCommand({
            inviteToken: invite.inviteToken,
            password: 'BarberPassword@123',
          }),
        ),
      InvalidInviteError,
    );
  });

  it('rejects weak passwords in RegisterTenantCommand with specific Portuguese issues', () => {
    for (const weak of ['123', 'abcdefgh', 'Abcdefgh', 'Abcdefg1']) {
      assert.throws(
        () =>
          new RegisterTenantCommand({
            tenantName: 'Barbearia MDV',
            slug: 'barbearia-mdv',
            ownerEmail: 'dono@mdv.com',
            password: weak,
          }),
        (err: unknown) => {
          assert.ok(err instanceof CommandValidationError);
          assert.ok((err.details?.length ?? 0) > 0);
          return true;
        },
      );
    }
  });
});
