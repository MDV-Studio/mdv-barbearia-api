import { UserRole } from '@mdv-barbearia-api/shared';
import { z } from 'zod';

export const userInviteDataSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  email: z.string().email(),
  role: z.enum([UserRole.PROFESSIONAL, UserRole.RECEPTION]),
  professionalId: z.string().uuid().nullable(),
  canRegisterPayments: z.boolean(),
  inviteToken: z.string().min(20),
  expiresAt: z.string().datetime(),
});

export type UserInviteData = z.infer<typeof userInviteDataSchema>;
