export const AppointmentSource = {
  WEB: 'web',
  WHATSAPP_BOT: 'whatsapp_bot',
  MANUAL: 'manual',
  WALK_IN: 'walk_in',
} as const;

export type AppointmentSource =
  (typeof AppointmentSource)[keyof typeof AppointmentSource];
