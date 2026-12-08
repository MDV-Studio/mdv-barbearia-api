import { DomainErrorCode } from '../../../../shared/domain/enums';
import { DomainError } from '../../../../shared/domain/errors';

export class TenantSlugAlreadyExistsError extends DomainError {
  constructor(slug: string) {
    super(
      DomainErrorCode.CONFLICT,
      `O identificador "${slug}" já está em uso por outra barbearia.`,
    );
  }
}
