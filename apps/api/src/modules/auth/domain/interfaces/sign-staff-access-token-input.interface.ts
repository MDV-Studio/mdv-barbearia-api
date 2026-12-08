import type { UserRole } from '@barber-saas/shared';

export interface SignStaffAccessTokenInput {
  userId: string;
  tenantId: string;
  role: UserRole;
  professionalId: string | null;
  canRegisterPayments: boolean;
}
