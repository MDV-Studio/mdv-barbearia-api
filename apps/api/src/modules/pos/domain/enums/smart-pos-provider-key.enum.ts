export const SmartPosProviderKey = {
  MERCADOPAGO_POINT: 'mercadopago_point',
  STONE_CONNECT: 'stone_connect',
  PAGBANK_CONNECT: 'pagbank_connect',
} as const;

export type SmartPosProviderKey =
  (typeof SmartPosProviderKey)[keyof typeof SmartPosProviderKey];
