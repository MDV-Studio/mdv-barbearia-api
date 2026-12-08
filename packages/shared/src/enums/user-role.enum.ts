export const UserRole = {
  OWNER: 'owner',
  PROFESSIONAL: 'professional',
  RECEPTION: 'reception',
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];
