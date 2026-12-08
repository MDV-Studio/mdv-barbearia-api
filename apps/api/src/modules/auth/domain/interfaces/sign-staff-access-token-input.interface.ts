import type { UserRole } from '@mdv-barbearia-api/shared';

export interface SignStaffAccessTokenInput {
  userId: string;
  tenantId: string;
  role: UserRole;
  professionalId: string | null;
  canRegisterPayments: boolean;
}
