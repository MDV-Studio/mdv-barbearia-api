import type { UserRole } from '@mdv-barbearia-api/shared';
import type { Permission } from '../../../../shared/domain/enums';

export interface AuthSessionUserOutput {
  id: string;
  tenantId: string;
  email: string;
  role: UserRole;
  professionalId: string | null;
  canRegisterPayments: boolean;
  permissions: readonly Permission[];
}

export interface AuthSessionOutput {
  accessToken: string;
  expiresInSeconds: number;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
  user: AuthSessionUserOutput;
}
