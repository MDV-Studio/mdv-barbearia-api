import { UserRole } from '@mdv-barbearia-api/shared';
import { z } from 'zod';
import { Permission } from '../../../../../shared/domain/enums';

export const authUserDataSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  email: z.string().email().optional(),
  role: z.enum([UserRole.OWNER, UserRole.PROFESSIONAL, UserRole.RECEPTION]),
  professionalId: z.string().uuid().nullable(),
  canRegisterPayments: z.boolean(),
  permissions: z.array(
    z.enum(Object.values(Permission) as [Permission, ...Permission[]]),
  ),
});

export type AuthUserData = z.infer<typeof authUserDataSchema>;
