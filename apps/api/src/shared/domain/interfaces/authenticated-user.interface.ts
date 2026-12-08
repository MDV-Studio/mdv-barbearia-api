import type { UserRole } from '@barber-saas/shared';
import type { Permission } from '../enums';

export interface AuthenticatedUser {
  userId: string;
  tenantId: string;
  role: UserRole;
  professionalId: string | null;
  canRegisterPayments: boolean;
  permissions: readonly Permission[];
}
