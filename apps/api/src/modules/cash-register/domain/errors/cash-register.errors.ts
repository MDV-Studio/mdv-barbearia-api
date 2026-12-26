import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class CashSessionAlreadyOpenError extends DomainError {
  constructor(message = 'Já existe uma sessão de caixa aberta para esta barbearia.') {
    super(DomainErrorCode.CONFLICT, message);
  }
}

export class CashSessionAlreadyClosedError extends DomainError {
  constructor(message = 'Esta sessão de caixa já foi fechada.') {
    super(DomainErrorCode.CONFLICT, message);
  }
}
