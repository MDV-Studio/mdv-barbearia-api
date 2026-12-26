import { PosIntegrationMode } from '@mdv-barbearia-api/shared';
import { Inject, Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '../../../../shared/domain/errors';
import {
  AUDIT_LOGGER,
  UNIT_OF_WORK,
  type AuditLogger,
  type UnitOfWork,
} from '../../../../shared/domain/ports';
import type { PosFeeRule, PosTerminal } from '../../domain/entities';
import {
  POS_TERMINAL_REPOSITORY,
  type PosTerminalRepository,
} from '../../domain/repositories';
import type {
  CreatePosTerminalCommand,
  SetPosFeeRulesCommand,
  UpdatePosTerminalCommand,
} from '../commands';

@Injectable()
export class ListPosTerminalsUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(POS_TERMINAL_REPOSITORY)
    private readonly posTerminalRepository: PosTerminalRepository,
  ) {}

  execute(tenantId: string, includeInactive: boolean): Promise<PosTerminal[]> {
    return this.unitOfWork.runInTenantTransaction(tenantId, () =>
      this.posTerminalRepository.findAll(tenantId, includeInactive),
    );
  }
}

@Injectable()
export class CreatePosTerminalUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(POS_TERMINAL_REPOSITORY)
    private readonly posTerminalRepository: PosTerminalRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    actorUserId: string,
    command: CreatePosTerminalCommand,
  ): Promise<PosTerminal> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const created = await this.posTerminalRepository.create({
        tenantId,
        name: command.props.name,
        acquirer: command.props.acquirer,
        integrationMode: PosIntegrationMode.MANUAL,
        serialNumber: command.props.serialNumber,
        active: command.props.active,
      });

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'POS_TERMINAL_CREATED',
        entity: 'pos_terminals',
        entityId: created.id,
        after: {
          name: created.name,
          acquirer: created.acquirer,
          integrationMode: created.integrationMode,
          serialNumber: created.serialNumber,
          active: created.active,
        },
      });

      return created;
    });
  }
}

@Injectable()
export class UpdatePosTerminalUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(POS_TERMINAL_REPOSITORY)
    private readonly posTerminalRepository: PosTerminalRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    terminalId: string,
    actorUserId: string,
    command: UpdatePosTerminalCommand,
  ): Promise<PosTerminal> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existing = await this.posTerminalRepository.findById(
        tenantId,
        terminalId,
      );
      if (!existing) {
        throw new ResourceNotFoundError('Maquineta não encontrada.');
      }

      const updated = await this.posTerminalRepository.update(
        tenantId,
        terminalId,
        command.props,
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'POS_TERMINAL_UPDATED',
        entity: 'pos_terminals',
        entityId: updated.id,
        before: {
          name: existing.name,
          acquirer: existing.acquirer,
          serialNumber: existing.serialNumber,
          active: existing.active,
        },
        after: {
          name: updated.name,
          acquirer: updated.acquirer,
          serialNumber: updated.serialNumber,
          active: updated.active,
        },
      });

      return updated;
    });
  }
}

@Injectable()
export class DeactivatePosTerminalUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(POS_TERMINAL_REPOSITORY)
    private readonly posTerminalRepository: PosTerminalRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    terminalId: string,
    actorUserId: string,
  ): Promise<PosTerminal> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existing = await this.posTerminalRepository.findById(
        tenantId,
        terminalId,
      );
      if (!existing) {
        throw new ResourceNotFoundError('Maquineta não encontrada.');
      }

      const updated = await this.posTerminalRepository.update(
        tenantId,
        terminalId,
        { active: false },
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'POS_TERMINAL_DEACTIVATED',
        entity: 'pos_terminals',
        entityId: updated.id,
        before: { active: existing.active },
        after: { active: updated.active },
      });

      return updated;
    });
  }
}

@Injectable()
export class SetPosFeeRulesUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
    @Inject(POS_TERMINAL_REPOSITORY)
    private readonly posTerminalRepository: PosTerminalRepository,
    @Inject(AUDIT_LOGGER)
    private readonly auditLogger: AuditLogger,
  ) {}

  execute(
    tenantId: string,
    terminalId: string,
    actorUserId: string,
    command: SetPosFeeRulesCommand,
  ): Promise<PosFeeRule[]> {
    return this.unitOfWork.runInTenantTransaction(tenantId, async () => {
      const existing = await this.posTerminalRepository.findById(
        tenantId,
        terminalId,
      );
      if (!existing) {
        throw new ResourceNotFoundError('Maquineta não encontrada.');
      }

      const saved = await this.posTerminalRepository.replaceFeeRules(
        tenantId,
        terminalId,
        command.props.rules,
      );

      await this.auditLogger.record({
        tenantId,
        userId: actorUserId,
        action: 'POS_FEE_RULES_UPDATED',
        entity: 'pos_terminals',
        entityId: terminalId,
        before: {
          rules: existing.feeRules.map((rule) => ({
            method: rule.method,
            installments: rule.installments,
            feePercent: rule.feePercent,
            fixedFeeCents: rule.fixedFeeCents,
            settlementDays: rule.settlementDays,
          })),
        },
        after: {
          rules: saved.map((rule) => ({
            method: rule.method,
            installments: rule.installments,
            feePercent: rule.feePercent,
            fixedFeeCents: rule.fixedFeeCents,
            settlementDays: rule.settlementDays,
          })),
        },
      });

      return saved;
    });
  }
}
