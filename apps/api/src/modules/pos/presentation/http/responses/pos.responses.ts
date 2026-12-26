import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  externalBankAccountDataSchema,
  externalBankAccountsListDataSchema,
  posFeeRulesListDataSchema,
  posTerminalDataSchema,
  posTerminalsListDataSchema,
  staticPixQrPayloadDataSchema,
  type ExternalBankAccountData,
  type ExternalBankAccountsListData,
  type PosFeeRulesListData,
  type PosTerminalData,
  type PosTerminalsListData,
  type StaticPixQrPayloadData,
} from '../schemas/pos-data.schema';

export class PosTerminalResponse extends ApiSuccessResponse<PosTerminalData> {
  constructor(
    data: PosTerminalData,
    message = 'Maquineta salva com sucesso.',
    status: number = HttpStatus.OK,
  ) {
    super(data, message, status, posTerminalDataSchema);
  }
}

export class PosTerminalsListResponse extends ApiSuccessResponse<PosTerminalsListData> {
  constructor(
    data: PosTerminalsListData,
    message = 'Maquinetas listadas com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, posTerminalsListDataSchema);
  }
}

export class PosFeeRulesListResponse extends ApiSuccessResponse<PosFeeRulesListData> {
  constructor(
    data: PosFeeRulesListData,
    message = 'Tabela de taxas atualizada com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, posFeeRulesListDataSchema);
  }
}

export class ExternalBankAccountResponse extends ApiSuccessResponse<ExternalBankAccountData> {
  constructor(
    data: ExternalBankAccountData,
    message = 'Conta externa salva com sucesso.',
    status: number = HttpStatus.OK,
  ) {
    super(data, message, status, externalBankAccountDataSchema);
  }
}

export class ExternalBankAccountsListResponse extends ApiSuccessResponse<ExternalBankAccountsListData> {
  constructor(
    data: ExternalBankAccountsListData,
    message = 'Contas externas listadas com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, externalBankAccountsListDataSchema);
  }
}

export class StaticPixQrPayloadResponse extends ApiSuccessResponse<StaticPixQrPayloadData> {
  constructor(data: StaticPixQrPayloadData) {
    super(
      data,
      'QR Code Pix estático gerado com sucesso.',
      HttpStatus.OK,
      staticPixQrPayloadDataSchema,
    );
  }
}
