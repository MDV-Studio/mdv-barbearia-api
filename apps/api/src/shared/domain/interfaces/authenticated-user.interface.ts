import type { UserRole } from '@mdv-barbearia-api/shared';
import type { Permission } from '../enums';

export interface AuthenticatedUser {
  userId: string;
  tenantId: string;
  role: UserRole;
  professionalId: string | null;
  canRegisterPayments: boolean;
  permissions: readonly Permission[];
}
