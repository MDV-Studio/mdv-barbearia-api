import { z } from 'zod';
import { authUserDataSchema } from './auth-user-data.schema';

export const authSessionDataSchema = z.object({
  accessToken: z.string().min(1),
  tokenType: z.literal('Bearer'),
  expiresInSeconds: z.number().int().positive(),
  user: authUserDataSchema,
});

export type AuthSessionData = z.infer<typeof authSessionDataSchema>;
