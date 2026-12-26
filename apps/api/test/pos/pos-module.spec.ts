import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FeeSource,
  PaymentMethod,
  PosIntegrationMode,
  UserRole,
} from '@mdv-barbearia-api/shared';
import {
  CreateExternalBankAccountCommand,
  CreatePosTerminalCommand,
  SetPosFeeRulesCommand,
} from '../../src/modules/pos/application/commands';
import {
  CreateExternalBankAccountUseCase,
  CreatePosTerminalUseCase,
  SetPosFeeRulesUseCase,
} from '../../src/modules/pos/application/use-cases';
import type {
  ExternalBankAccount,
  PosFeeRule,
  PosTerminal,
} from '../../src/modules/pos/domain/entities';
import type {
  ExternalBankAccountRepository,
  PosTerminalRepository,
} from '../../src/modules/pos/domain/repositories';
import { resolvePosFee } from '../../src/modules/pos/domain/services';
import { ExternalBankAccountsController } from '../../src/modules/pos/presentation/http/controllers/external-bank-accounts.controller';
import { PosTerminalsController } from '../../src/modules/pos/presentation/http/controllers/pos-terminals.controller';
import { CommandValidationError } from '../../src/shared/domain/errors';
import type { AuditLogEntry } from '../../src/shared/domain/interfaces';
import type { AuditLogger, UnitOfWork } from '../../src/shared/domain/ports';
import { ROLES_KEY } from '../../src/shared/presentation/http/decorators';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const TERMINAL_ID = '33333333-3333-4333-8333-333333333333';

function createFakeUnitOfWork(): UnitOfWork {
  return {
    runInTransaction: async <T>(work: () => Promise<T>): Promise<T> => work(),
    runInTenantTransaction: async <T>(
      _tenantId: string,
      work: () => Promise<T>,
    ): Promise<T> => work(),
  };
}

describe('POS Module (SPEC-pos)', () => {
  it('calculates estimated fee using shared monetary helper and preserves provider_actual when supplied', () => {
    const rules: PosFeeRule[] = [
      {
        id: '44444444-4444-4444-8444-444444444444',
        tenantId: TENANT_ID,
        posTerminalId: TERMINAL_ID,
        method: PaymentMethod.CREDIT_CARD,
        installments: 1,
        feePercent: 3.49,
        fixedFeeCents: 0,
        settlementDays: 30,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const estimated = resolvePosFee({
      grossCents: 5000,
      method: PaymentMethod.CREDIT_CARD,
      installments: 1,
      rules,
    });

    assert.equal(estimated.feeCents, 175);
    assert.equal(estimated.netCents, 4825);
    assert.equal(estimated.feeSource, FeeSource.ESTIMATED_PROFILE);
    assert.equal(estimated.settlementDays, 30);

    const actual = resolvePosFee({
      grossCents: 5000,
      method: PaymentMethod.CREDIT_CARD,
      installments: 1,
      rules,
      providerActualFeeCents: 149,
    });

    assert.equal(actual.feeCents, 149);
    assert.equal(actual.netCents, 4851);
    assert.equal(actual.feeSource, FeeSource.PROVIDER_ACTUAL);
  });

  it('rejects duplicate fee rules or installments > 1 on debit/pix via Zod command validation', () => {
    assert.throws(
      () =>
        new SetPosFeeRulesCommand({
          rules: [
            {
              method: PaymentMethod.DEBIT_CARD,
              installments: 2,
              feePercent: 1.99,
            },
          ],
        }),
      CommandValidationError,
    );

    assert.throws(
      () =>
        new SetPosFeeRulesCommand({
          rules: [
            {
              method: PaymentMethod.CREDIT_CARD,
              installments: 1,
              feePercent: 3.49,
            },
            {
              method: PaymentMethod.CREDIT_CARD,
              installments: 1,
              feePercent: 4.0,
            },
          ],
        }),
      CommandValidationError,
    );
  });

  it('creates terminal, replaces fee rules, and creates external account with audit logs', async () => {
    const audits: AuditLogEntry[] = [];
    const auditLogger: AuditLogger = {
      record: async (entry) => {
        audits.push(entry);
      },
    };

    const terminals = new Map<string, PosTerminal>();
    const terminalRepo: PosTerminalRepository = {
      findAll: async () => [...terminals.values()],
      findById: async (_t, id) => terminals.get(id) ?? null,
      create: async (input) => {
        const created: PosTerminal = {
          id: TERMINAL_ID,
          tenantId: input.tenantId,
          name: input.name,
          acquirer: input.acquirer,
          integrationMode: input.integrationMode,
          providerKey: null,
          externalTerminalId: null,
          serialNumber: input.serialNumber,
          active: input.active,
          feeRules: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        terminals.set(created.id, created);
        return created;
      },
      update: async (_t, id, input) => {
        const prev = terminals.get(id)!;
        const next: PosTerminal = { ...prev, ...input, updatedAt: new Date() };
        terminals.set(id, next);
        return next;
      },
      replaceFeeRules: async (tenantId, terminalId, rules) => {
        const saved: PosFeeRule[] = rules.map((r, i) => ({
          id: `55555555-5555-4555-8555-55555555555${i}`,
          tenantId,
          posTerminalId: terminalId,
          method: r.method,
          installments: r.installments,
          feePercent: r.feePercent,
          fixedFeeCents: r.fixedFeeCents,
          settlementDays: r.settlementDays,
          createdAt: new Date(),
          updatedAt: new Date(),
        }));
        const prev = terminals.get(terminalId)!;
        terminals.set(terminalId, { ...prev, feeRules: saved });
        return saved;
      },
    };

    const accounts = new Map<string, ExternalBankAccount>();
    const accountRepo: ExternalBankAccountRepository = {
      findAll: async () => [...accounts.values()],
      findById: async (_t, id) => accounts.get(id) ?? null,
      create: async (input) => {
        const created: ExternalBankAccount = {
          id: '66666666-6666-4666-8666-666666666666',
          ...input,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        accounts.set(created.id, created);
        return created;
      },
      update: async (_t, id, input) => {
        const prev = accounts.get(id)!;
        const next = { ...prev, ...input, updatedAt: new Date() };
        accounts.set(id, next);
        return next;
      },
    };

    const uow = createFakeUnitOfWork();
    const createTerminal = new CreatePosTerminalUseCase(
      uow,
      terminalRepo,
      auditLogger,
    );
    const setFeeRules = new SetPosFeeRulesUseCase(uow, terminalRepo, auditLogger);
    const createAccount = new CreateExternalBankAccountUseCase(
      uow,
      accountRepo,
      auditLogger,
    );

    const terminal = await createTerminal.execute(
      TENANT_ID,
      USER_ID,
      new CreatePosTerminalCommand({
        name: 'Stone Balcão',
        acquirer: 'Stone',
      }),
    );
    assert.equal(terminal.integrationMode, PosIntegrationMode.MANUAL);

    const savedRules = await setFeeRules.execute(
      TENANT_ID,
      terminal.id,
      USER_ID,
      new SetPosFeeRulesCommand({
        rules: [
          {
            method: PaymentMethod.DEBIT_CARD,
            installments: 1,
            feePercent: 1.99,
            settlementDays: 1,
          },
          {
            method: PaymentMethod.CREDIT_CARD,
            installments: 3,
            feePercent: 5.49,
            settlementDays: 30,
          },
        ],
      }),
    );
    assert.equal(savedRules.length, 2);

    const account = await createAccount.execute(
      TENANT_ID,
      USER_ID,
      new CreateExternalBankAccountCommand({
        label: 'Nubank PJ',
        bankName: 'Nubank',
        pixKeyType: 'cnpj',
        pixKeyMasked: '12.345.***/0001-99',
      }),
    );
    assert.equal(account.bankName, 'Nubank');

    assert.deepEqual(
      audits.map((a) => a.action),
      [
        'POS_TERMINAL_CREATED',
        'POS_FEE_RULES_UPDATED',
        'EXTERNAL_BANK_ACCOUNT_CREATED',
      ],
    );
  });

  it('restricts write routes on POS and external account controllers to owner role', () => {
    const terminalCreateRoles = Reflect.getMetadata(
      ROLES_KEY,
      PosTerminalsController.prototype.create,
    );
    const feeRulesRoles = Reflect.getMetadata(
      ROLES_KEY,
      PosTerminalsController.prototype.setFeeRules,
    );
    const accountCreateRoles = Reflect.getMetadata(
      ROLES_KEY,
      ExternalBankAccountsController.prototype.create,
    );

    assert.deepEqual(terminalCreateRoles, [UserRole.OWNER]);
    assert.deepEqual(feeRulesRoles, [UserRole.OWNER]);
    assert.deepEqual(accountCreateRoles, [UserRole.OWNER]);
  });
});
