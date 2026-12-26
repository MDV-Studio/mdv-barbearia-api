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
  CreateExternalBankAccountCommand,
  GenerateStaticPixPayloadCommand,
  UpdateExternalBankAccountCommand,
} from '../../../application/commands';
import {
  CreateExternalBankAccountUseCase,
  DeactivateExternalBankAccountUseCase,
  GenerateExternalAccountPixPayloadUseCase,
  ListExternalBankAccountsUseCase,
  UpdateExternalBankAccountUseCase,
} from '../../../application/use-cases';
import type { ExternalBankAccount } from '../../../domain/entities';
import {
  ExternalBankAccountResponse,
  ExternalBankAccountsListResponse,
  StaticPixQrPayloadResponse,
} from '../responses/pos.responses';
import type { ExternalBankAccountData } from '../schemas/pos-data.schema';

@Controller('admin/external-bank-accounts')
export class ExternalBankAccountsController {
  constructor(
    private readonly listExternalBankAccountsUseCase: ListExternalBankAccountsUseCase,
    private readonly createExternalBankAccountUseCase: CreateExternalBankAccountUseCase,
    private readonly updateExternalBankAccountUseCase: UpdateExternalBankAccountUseCase,
    private readonly deactivateExternalBankAccountUseCase: DeactivateExternalBankAccountUseCase,
    private readonly generateExternalAccountPixPayloadUseCase: GenerateExternalAccountPixPayloadUseCase,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('includeInactive') includeInactive?: string,
  ): Promise<ExternalBankAccountsListResponse> {
    const items = await this.listExternalBankAccountsUseCase.execute(
      user.tenantId,
      includeInactive === 'true',
    );

    return new ExternalBankAccountsListResponse({
      items: items.map((item) => this.serialize(item)),
      total: items.length,
    });
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.EXTERNAL_ACCOUNT_MANAGE)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<ExternalBankAccountResponse> {
    const command = new CreateExternalBankAccountCommand(body);
    const created = await this.createExternalBankAccountUseCase.execute(
      user.tenantId,
      user.userId,
      command,
    );

    return new ExternalBankAccountResponse(
      this.serialize(created),
      'Conta externa cadastrada com sucesso.',
      HttpStatus.CREATED,
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.EXTERNAL_ACCOUNT_MANAGE)
  @Patch(':id')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ): Promise<ExternalBankAccountResponse> {
    const command = new UpdateExternalBankAccountCommand(body);
    const updated = await this.updateExternalBankAccountUseCase.execute(
      user.tenantId,
      id,
      user.userId,
      command,
    );

    return new ExternalBankAccountResponse(
      this.serialize(updated),
      'Conta externa atualizada com sucesso.',
    );
  }

  @Roles(UserRole.OWNER)
  @RequirePermissions(Permission.EXTERNAL_ACCOUNT_MANAGE)
  @Delete(':id')
  async deactivate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ExternalBankAccountResponse> {
    const deactivated = await this.deactivateExternalBankAccountUseCase.execute(
      user.tenantId,
      id,
      user.userId,
    );

    return new ExternalBankAccountResponse(
      this.serialize(deactivated),
      'Conta externa desativada com sucesso.',
    );
  }

  @RequirePermissions(Permission.PAYMENT_REGISTER)
  @Post(':id/pix-payload')
  @HttpCode(HttpStatus.OK)
  async generatePixPayload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
  ): Promise<StaticPixQrPayloadResponse> {
    const command = new GenerateStaticPixPayloadCommand(body);
    const result = await this.generateExternalAccountPixPayloadUseCase.execute(
      user.tenantId,
      id,
      command,
    );

    return new StaticPixQrPayloadResponse(result);
  }

  private serialize(account: ExternalBankAccount): ExternalBankAccountData {
    return {
      id: account.id,
      tenantId: account.tenantId,
      label: account.label,
      bankName: account.bankName,
      pixKeyType: account.pixKeyType,
      pixKeyMasked: account.pixKeyMasked,
      beneficiaryName: account.beneficiaryName,
      beneficiaryCity: account.beneficiaryCity,
      hasQrCode: Boolean(account.pixKeyEncrypted),
      active: account.active,
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
    };
  }
}
