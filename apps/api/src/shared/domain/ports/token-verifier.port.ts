import type { AuthenticatedUser } from '../interfaces';

export const TOKEN_VERIFIER = Symbol('TOKEN_VERIFIER');

export interface TokenVerifier {
  verifyStaffAccessToken(token: string): AuthenticatedUser;
}
