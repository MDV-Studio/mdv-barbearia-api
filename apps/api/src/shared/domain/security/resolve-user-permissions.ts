import { UserRole } from '@mdv-barbearia-api/shared';
import { Permission } from '../enums/permission.enum';

const OWNER_PERMISSIONS: readonly Permission[] = Object.values(Permission);

const RECEPTION_PERMISSIONS: readonly Permission[] = [
  Permission.APPOINTMENT_READ_ALL,
  Permission.APPOINTMENT_READ_OWN,
  Permission.APPOINTMENT_WRITE_ALL,
  Permission.APPOINTMENT_WRITE_OWN,
  Permission.PAYMENT_REGISTER,
  Permission.MANUAL_DISCOUNT_APPLY,
  Permission.CASH_SESSION_OPERATE,
];

const PROFESSIONAL_BASE_PERMISSIONS: readonly Permission[] = [
  Permission.APPOINTMENT_READ_OWN,
  Permission.APPOINTMENT_WRITE_OWN,
  Permission.REPORT_READ_OWN_COMMISSIONS,
];

/**
 * Resolve permissões efetivas de RBAC conforme perfil e flag `canRegisterPayments` (RF03).
 */
export function resolveUserPermissions(
  role: UserRole,
  canRegisterPayments: boolean,
): readonly Permission[] {
  if (role === UserRole.OWNER) {
    return OWNER_PERMISSIONS;
  }

  if (role === UserRole.RECEPTION) {
    return RECEPTION_PERMISSIONS;
  }

  return canRegisterPayments
    ? [...PROFESSIONAL_BASE_PERMISSIONS, Permission.PAYMENT_REGISTER]
    : PROFESSIONAL_BASE_PERMISSIONS;
}
