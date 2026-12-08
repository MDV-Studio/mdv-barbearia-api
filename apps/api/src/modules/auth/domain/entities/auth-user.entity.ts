import type { UserRole } from '@mdv-barbearia-api/shared';

export interface AuthUserProps {
  id: string;
  tenantId: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  professionalId: string | null;
  canRegisterPayments: boolean;
  active: boolean;
}

export class AuthUser {
  readonly id: string;
  readonly tenantId: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly role: UserRole;
  readonly professionalId: string | null;
  readonly canRegisterPayments: boolean;
  readonly active: boolean;

  constructor(props: AuthUserProps) {
    this.id = props.id;
    this.tenantId = props.tenantId;
    this.email = props.email;
    this.passwordHash = props.passwordHash;
    this.role = props.role;
    this.professionalId = props.professionalId;
    this.canRegisterPayments = props.canRegisterPayments;
    this.active = props.active;
  }
}
