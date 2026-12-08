import { z } from 'zod';

export const logoutDataSchema = z.object({
  loggedOut: z.literal(true),
});

export type LogoutData = z.infer<typeof logoutDataSchema>;
