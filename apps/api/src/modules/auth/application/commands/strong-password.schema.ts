import { z } from 'zod';

export const strongPasswordSchema = z
  .string()
  .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
  .max(128, 'A senha pode ter no máximo 128 caracteres.')
  .regex(/[A-Z]/, 'A senha precisa conter ao menos 1 letra maiúscula.')
  .regex(/[a-z]/, 'A senha precisa conter ao menos 1 letra minúscula.')
  .regex(/\d/, 'A senha precisa conter ao menos 1 número.')
  .regex(
    /[^A-Za-z0-9]/,
    'A senha precisa conter ao menos 1 símbolo (ex.: !@#$%).',
  );
