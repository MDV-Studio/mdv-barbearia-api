import { HttpStatus } from '@nestjs/common';
import { ApiSuccessResponse } from '../../../../../shared/presentation/http/responses';
import {
  cashMovementCreatedDataSchema,
  cashSessionDataSchema,
  currentCashSessionDataSchema,
  type CashMovementCreatedData,
  type CashSessionData,
  type CurrentCashSessionData,
} from '../schemas/cash-register-data.schema';

export class CurrentCashSessionResponse extends ApiSuccessResponse<CurrentCashSessionData> {
  constructor(
    data: CurrentCashSessionData,
    message = 'Sessão de caixa consultada com sucesso.',
    status: number = HttpStatus.OK,
  ) {
    super(data, message, status, currentCashSessionDataSchema);
  }
}

export class CashMovementCreatedResponse extends ApiSuccessResponse<CashMovementCreatedData> {
  constructor(
    data: CashMovementCreatedData,
    message = 'Movimentação de caixa registrada com sucesso.',
  ) {
    super(data, message, HttpStatus.CREATED, cashMovementCreatedDataSchema);
  }
}

export class CashSessionClosedResponse extends ApiSuccessResponse<CashSessionData> {
  constructor(
    data: CashSessionData,
    message = 'Sessão de caixa fechada com sucesso.',
  ) {
    super(data, message, HttpStatus.OK, cashSessionDataSchema);
  }
}
