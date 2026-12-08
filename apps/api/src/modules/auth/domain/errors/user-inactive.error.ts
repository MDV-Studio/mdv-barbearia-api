import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class UserInactiveError extends DomainError {
  constructor(message = 'Usuário inativo. Contate o administrador da barbearia.') {
    super(DomainErrorCode.FORBIDDEN, message);
  }
}
