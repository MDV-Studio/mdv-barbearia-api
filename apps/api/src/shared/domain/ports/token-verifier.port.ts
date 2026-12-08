import type { AuthenticatedUser } from '../interfaces';

export const TOKEN_VERIFIER = Symbol('TOKEN_VERIFIER');

/**
 * Porta transversal usada pelo guard global de autenticação para validar tokens RS256
 * sem acoplar a camada `shared/` aos detalhes internos do módulo `auth`.
 */
export interface TokenVerifier {
  verifyStaffAccessToken(token: string): AuthenticatedUser;
}
