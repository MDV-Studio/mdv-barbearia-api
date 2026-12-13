import type { Request } from 'express';
import type { AuthenticatedUser } from '../../../domain/interfaces';

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  correlationId?: string;
}
