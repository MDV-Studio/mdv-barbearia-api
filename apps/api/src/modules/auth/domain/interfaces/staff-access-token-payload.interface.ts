import type { UserRole } from '@barber-saas/shared';
import type { TokenType } from '../enums';

export interface StaffAccessTokenPayload {
  sub: string;
  tenantId: string;
  role: UserRole;
  professionalId: string | null;
  canRegisterPayments: boolean;
  tokenType: typeof TokenType.STAFF_ACCESS;
  jti: string;
}
