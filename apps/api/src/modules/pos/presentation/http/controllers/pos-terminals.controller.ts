import { UserRole } from '@mdv-barbearia-api/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Permission } from '../../../../../shared/domain/enums';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../../../../shared/presentation/http/decorators';
import {
  CreatePosTerminalCommand,
  SetPosFeeRulesCommand,
  UpdatePosTerminalCommand,
} from '../../../application/commands';
import {
  CreatePosTerminalUseCase,
  DeactivatePosTerminalUseCase,
  ListPosTerminalsUseCase,
  SetPosFeeRulesUseCase,
  UpdatePosTerminalUseCase,
} from '../../../application/use-cases';
import type { PosFeeRule, PosTerminal } from '../../../domain/entities';
import {
  PosFeeRulesListResponse,
  PosTerminalResponse,
  PosTerminalsListResponse,
} from '../responses/pos.responses';
import type { PosFeeRuleData, PosTerminalData } from '../schemas/pos-data.schema';

@Controller('admin/pos-terminals')
export class PosTerminalsController {
  constructor(
    private readonly listPosTerminalsUseCase: ListPosTerminalsUseCase,
    private readonly createPosTerminalUseCase: CreatePosTerminalUseCase,
    private readonly updatePosTerminalUseCase: UpdatePosTerminalUseCase,
    private readonly deactivatePosTerminalUseCase: DeactivatePosTerminalUseCase,
    private readonly setPosFeeRulesUseCase: SetPosFeeRulesUseCase,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('includeInactive') includeInactive?: string,
  ): Promise<PosTerminalsListResponse> {
    const items = await this.listPosTerminalsUseCase.execute(
      user.tenantId,
      includeInactive === 'true',
    );

    return new PosTerminalsListResponse({
      items: items.map((item) => this.serializeTerminal(item)),
      total: items.length,
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.POS_MANAGE)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<PosTerminalResponse> {
    const command = new CreatePosTerminalCommand(body);
    const created = await this.createPosTerminalUseCase.execute(
      user.tenantId,
      user.userId,
      command,
    );

    return new PosTerminalResponse(
      this.serializeTerminal(created),
      'Maquineta cadastrada com sucesso.',
      HttpStatus.CREATED,
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.POS_MANAGE)
  @Patch(':id')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ): Promise<PosTerminalResponse> {
    const command = new UpdatePosTerminalCommand(body);
    const updated = await this.updatePosTerminalUseCase.execute(
      user.tenantId,
      id,
      user.userId,
      command,
    );

    return new PosTerminalResponse(
      this.serializeTerminal(updated),
      'Maquineta atualizada com sucesso.',
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.POS_MANAGE)
  @Delete(':id')
  async deactivate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<PosTerminalResponse> {
    const deactivated = await this.deactivatePosTerminalUseCase.execute(
      user.tenantId,
      id,
      user.userId,
    );

    return new PosTerminalResponse(
      this.serializeTerminal(deactivated),
      'Maquineta desativada com sucesso.',
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.POS_MANAGE)
  @Put(':id/fee-rules')
  async setFeeRules(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ): Promise<PosFeeRulesListResponse> {
    const command = new SetPosFeeRulesCommand(body);
    const rules = await this.setPosFeeRulesUseCase.execute(
      user.tenantId,
      id,
      user.userId,
      command,
    );

    return new PosFeeRulesListResponse({
      items: rules.map((rule) => this.serializeFeeRule(rule)),
      total: rules.length,
    });
  }

  private serializeFeeRule(rule: PosFeeRule): PosFeeRuleData {
    return {
      id: rule.id,
      posTerminalId: rule.posTerminalId,
      method: rule.method,
      installments: rule.installments,
      feePercent: rule.feePercent,
      fixedFeeCents: rule.fixedFeeCents,
      settlementDays: rule.settlementDays,
      createdAt: rule.createdAt.toISOString(),
      updatedAt: rule.updatedAt.toISOString(),
    };
  }

  private serializeTerminal(terminal: PosTerminal): PosTerminalData {
    return {
      id: terminal.id,
      tenantId: terminal.tenantId,
      name: terminal.name,
      acquirer: terminal.acquirer,
      integrationMode: terminal.integrationMode,
      providerKey: terminal.providerKey,
      externalTerminalId: terminal.externalTerminalId,
      serialNumber: terminal.serialNumber,
      active: terminal.active,
      feeRules: terminal.feeRules.map((rule) => this.serializeFeeRule(rule)),
      createdAt: terminal.createdAt.toISOString(),
      updatedAt: terminal.updatedAt.toISOString(),
    };
  }
}
