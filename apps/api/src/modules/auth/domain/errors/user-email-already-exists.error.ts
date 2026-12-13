import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class UserEmailAlreadyExistsError extends DomainError {
  constructor(email: string) {
    super(
      DomainErrorCode.CONFLICT,
      `O e-mail "${email}" já possui conta nesta barbearia.`,
    );
  }
}
