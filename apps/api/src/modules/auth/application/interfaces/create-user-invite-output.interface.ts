import type { UserRole } from '@mdv-barbearia-api/shared';

export interface CreateUserInviteOutput {
  id: string;
  tenantId: string;
  email: string;
  role: UserRole;
  professionalId: string | null;
  canRegisterPayments: boolean;
  inviteToken: string;
  expiresAt: Date;
}
