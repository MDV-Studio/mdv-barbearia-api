export const BookingOperation = {
  ADMIN: 'admin',
  PUBLIC: 'public',
  WHATSAPP: 'whatsapp',
} as const;

export type BookingOperation = (typeof BookingOperation)[keyof typeof BookingOperation];
