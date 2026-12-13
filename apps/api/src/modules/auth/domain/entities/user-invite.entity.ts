import type { UserRole } from '@mdv-barbearia-api/shared';

export interface UserInviteProps {
  id: string;
  tenantId: string;
  email: string;
  role: UserRole;
  professionalId: string | null;
  canRegisterPayments: boolean;
  tokenHash: string;
  invitedByUserId: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  createdAt: Date;
}

export class UserInvite {
  readonly id: string;
  readonly tenantId: string;
  readonly email: string;
  readonly role: UserRole;
  readonly professionalId: string | null;
  readonly canRegisterPayments: boolean;
  readonly tokenHash: string;
  readonly invitedByUserId: string;
  readonly expiresAt: Date;
  readonly acceptedAt: Date | null;
  readonly createdAt: Date;

  constructor(props: UserInviteProps) {
    this.id = props.id;
    this.tenantId = props.tenantId;
    this.email = props.email;
    this.role = props.role;
    this.professionalId = props.professionalId;
    this.canRegisterPayments = props.canRegisterPayments;
    this.tokenHash = props.tokenHash;
    this.invitedByUserId = props.invitedByUserId;
    this.expiresAt = props.expiresAt;
    this.acceptedAt = props.acceptedAt;
    this.createdAt = props.createdAt;
  }

  isAccepted(): boolean {
    return this.acceptedAt !== null;
  }

  isExpired(now: Date = new Date()): boolean {
    return this.expiresAt.getTime() <= now.getTime();
  }
}
