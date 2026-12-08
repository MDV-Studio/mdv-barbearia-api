export const MessageLanguageCode = {
  PT_BR: 'pt_BR',
} as const;

export type MessageLanguageCode =
  (typeof MessageLanguageCode)[keyof typeof MessageLanguageCode];
