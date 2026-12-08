import type { TokenVerifier } from '../../../../shared/domain/ports';
import type {
  SignStaffAccessTokenInput,
  SignedAccessTokenResult,
} from '../interfaces';

export const TOKEN_PROVIDER = Symbol('TOKEN_PROVIDER');

export interface TokenProvider extends TokenVerifier {
  signStaffAccessToken(input: SignStaffAccessTokenInput): SignedAccessTokenResult;
  generateOpaqueRefreshToken(tenantId: string): {
    rawToken: string;
    tokenHash: string;
    expiresAt: Date;
  };
  hashRefreshToken(rawToken: string): string;
  extractTenantIdFromRefreshToken(rawToken: string): string | null;
}
