import { Inject, Injectable } from '@nestjs/common';
import * as QRCode from 'qrcode';
import { DomainErrorCode } from '../../../../shared/domain/enums';
import {
  DomainError,
  ResourceNotFoundError,
} from '../../../../shared/domain/errors';
import {
  AUDIT_LOGGER,
  SECRETS_CIPHER,
  UNIT_OF_WORK,
  type AuditLogger,
  type SecretsCipher,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import type { ExternalBankAccount } from '../../domain/entities';
import {
  EXTERNAL_BANK_ACCOUNT_REPOSITORY,
  type ExternalBankAccountRepository,
} from '../../domain/repositories';
import { generateStaticPixBrCode, maskPixKey } from '../../domain/services';
import type {
  CreateExternalBankAccountCommand,
  GenerateStaticPixPayloadCommand,
  UpdateExternalBankAccountCommand,
} from '../commands';

class MissingPixKeyForQrError extends DomainError {
  constructor() {
    super(
      DomainErrorCode.BUSINESS_RULE_VIOLATION,
      'Cadastre a chave Pix completa nesta conta para gerar o QR Code com valor exato.',
    );
  }
}

export interface StaticPixQrPayloadResult {
  readonly accountId: string;
  readonly label: string;
  readonly bankName: string;
  readonly beneficiaryName: string;
  readonly pixKeyMasked: string;
  readonly amountCents: number;
  readonly brCode: string;
  readonly qrCodeDataUrl: string;
}

@Injectable()
export class ListExternalBankAccountsUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(EXTERNAL_BANK_ACCOUNT_REPOSITORY)
    private readonly externalBankAccountRepository: ExternalBankAccountRepository,
  ) {}

  execute(
    tenantId: string,
    includeInactive: boolean,
  ): Promise<ExternalBankAccount[]> {
    return this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.externalBankAccountRepository.findAll(tenantId, includeInactive),
    );
  }
}

@Injectable()
export class CreateExternalBankAccountUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(EXTERNAL_BANK_ACCOUNT_REPOSITORY)
    private readonly externalBankAccountRepository: ExternalBankAccountRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
    @Inject(SECRETS_CIPHER)
    private readonly secretsCipher?: SecretsCipher,
  ) {}

  execute(
    tenantId: string,
    actorUserId: string,
    command: CreateExternalBankAccountCommand,
  ): Promise<ExternalBankAccount> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const rawKey = command.props.pixKey?.trim() || null;
      const pixKeyEncrypted =
        rawKey && this.secretsCipher ? this.secretsCipher.encrypt(rawKey) : null;
      const pixKeyMasked =
        command.props.pixKeyMasked?.trim() ||
        (rawKey ? maskPixKey(rawKey, command.props.pixKeyType) : '***');

      const created = await this.externalBankAccountRepository.create({
        tenantId,
        label: command.props.label,
        bankName: command.props.bankName,
        pixKeyType: command.props.pixKeyType,
        pixKeyMasked,
        pixKeyEncrypted,
        beneficiaryName: command.props.beneficiaryName,
        beneficiaryCity: command.props.beneficiaryCity,
        active: command.props.active,
      });

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'EXTERNAL_BANK_ACCOUNT_CREATED',
        entity: 'external_bank_accounts',
        entityId: created.id,
        after: {
          label: created.label,
          bankName: created.bankName,
          pixKeyType: created.pixKeyType,
          pixKeyMasked: created.pixKeyMasked,
          hasQrCode: Boolean(created.pixKeyEncrypted),
          active: created.active,
        },
      });

      return created;
    });
  }
}

@Injectable()
export class UpdateExternalBankAccountUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(EXTERNAL_BANK_ACCOUNT_REPOSITORY)
    private readonly externalBankAccountRepository: ExternalBankAccountRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
    @Inject(SECRETS_CIPHER)
    private readonly secretsCipher?: SecretsCipher,
  ) {}

  execute(
    tenantId: string,
    accountId: string,
    actorUserId: string,
    command: UpdateExternalBankAccountCommand,
  ): Promise<ExternalBankAccount> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existing = await this.externalBankAccountRepository.findById(
        tenantId,
        accountId,
      );
      if (!existing) {
        throw new ResourceNotFoundError('Conta externa não encontrada.');
      }

      const rawKey = command.props.pixKey?.trim();
      const nextKeyType = command.props.pixKeyType ?? existing.pixKeyType;
      const pixKeyEncrypted =
        rawKey && this.secretsCipher
          ? this.secretsCipher.encrypt(rawKey)
          : command.props.pixKey === null
            ? null
            : undefined;
      const pixKeyMasked =
        command.props.pixKeyMasked ??
        (rawKey ? maskPixKey(rawKey, nextKeyType) : undefined);

      const updated = await this.externalBankAccountRepository.update(
        tenantId,
        accountId,
        {
          label: command.props.label,
          bankName: command.props.bankName,
          pixKeyType: command.props.pixKeyType,
          pixKeyMasked,
          pixKeyEncrypted,
          beneficiaryName: command.props.beneficiaryName,
          beneficiaryCity: command.props.beneficiaryCity,
          active: command.props.active,
        },
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'EXTERNAL_BANK_ACCOUNT_UPDATED',
        entity: 'external_bank_accounts',
        entityId: updated.id,
        before: {
          label: existing.label,
          bankName: existing.bankName,
          pixKeyType: existing.pixKeyType,
          pixKeyMasked: existing.pixKeyMasked,
          active: existing.active,
        },
        after: {
          label: updated.label,
          bankName: updated.bankName,
          pixKeyType: updated.pixKeyType,
          pixKeyMasked: updated.pixKeyMasked,
          hasQrCode: Boolean(updated.pixKeyEncrypted),
          active: updated.active,
        },
      });

      return updated;
    });
  }
}

@Injectable()
export class DeactivateExternalBankAccountUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(EXTERNAL_BANK_ACCOUNT_REPOSITORY)
    private readonly externalBankAccountRepository: ExternalBankAccountRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    accountId: string,
    actorUserId: string,
  ): Promise<ExternalBankAccount> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existing = await this.externalBankAccountRepository.findById(
        tenantId,
        accountId,
      );
      if (!existing) {
        throw new ResourceNotFoundError('Conta externa não encontrada.');
      }

      const updated = await this.externalBankAccountRepository.update(
        tenantId,
        accountId,
        { active: false },
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'EXTERNAL_BANK_ACCOUNT_DEACTIVATED',
        entity: 'external_bank_accounts',
        entityId: updated.id,
        before: { active: existing.active },
        after: { active: updated.active },
      });

      return updated;
    });
  }
}

@Injectable()
export class GenerateExternalAccountPixPayloadUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(EXTERNAL_BANK_ACCOUNT_REPOSITORY)
    private readonly externalBankAccountRepository: ExternalBankAccountRepository,
    @Inject(SECRETS_CIPHER)
    private readonly secretsCipher: SecretsCipher,
  ) {}

  execute(
    tenantId: string,
    accountId: string,
    command: GenerateStaticPixPayloadCommand,
  ): Promise<StaticPixQrPayloadResult> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const account = await this.externalBankAccountRepository.findById(
        tenantId,
        accountId,
      );
      if (!account || !account.active) {
        throw new ResourceNotFoundError('Conta externa ativa não encontrada.');
      }
      if (!account.pixKeyEncrypted) {
        throw new MissingPixKeyForQrError();
      }

      const pixKey = this.secretsCipher.decrypt(account.pixKeyEncrypted);
      const beneficiaryName = account.beneficiaryName ?? account.label;
      const beneficiaryCity = account.beneficiaryCity ?? 'MACEIO';
      const brCode = generateStaticPixBrCode({
        pixKey,
        beneficiaryName,
        beneficiaryCity,
        amountCents: command.props.amountCents,
        txid: command.props.reference,
      });
      const qrCodeDataUrl = await QRCode.toDataURL(brCode, {
        width: 240,
        margin: 1,
      });

      return {
        accountId: account.id,
        label: account.label,
        bankName: account.bankName,
        beneficiaryName,
        pixKeyMasked: account.pixKeyMasked,
        amountCents: command.props.amountCents,
        brCode,
        qrCodeDataUrl,
      };
    });
  }
}
