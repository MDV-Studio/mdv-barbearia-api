export interface PixChargeResult {
  providerPaymentId: string;
  qrCodePayload: string;
  qrCodeImageBase64?: string;
  expiresAt: Date;
}
