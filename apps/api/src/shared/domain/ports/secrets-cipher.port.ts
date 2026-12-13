export const SECRETS_CIPHER = Symbol('SECRETS_CIPHER');

export interface SecretsCipher {
  encrypt(plainText: string): string;
  decrypt(cipherText: string): string;
}
