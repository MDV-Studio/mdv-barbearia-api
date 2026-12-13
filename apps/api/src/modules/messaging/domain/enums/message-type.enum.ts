export const MessageType = {
  TEMPLATE: 'template',
  TEXT: 'text',
  INTERACTIVE: 'interactive',
} as const;

export type MessageType = (typeof MessageType)[keyof typeof MessageType];
