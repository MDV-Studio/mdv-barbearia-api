import type { WhatsappAccountStatus } from '../enums';

export interface WhatsappAccountProps {
  id: string;
  tenantId: string;
  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber: string | null;
  encryptedAccessToken: string;
  status: WhatsappAccountStatus;
  botEnabled: boolean;
  lastHealthCheckAt: Date | null;
  updatedAt: Date;
}

export class WhatsappAccount {
  readonly id: string;
  readonly tenantId: string;
  readonly wabaId: string;
  readonly phoneNumberId: string;
  readonly displayPhoneNumber: string | null;
  readonly encryptedAccessToken: string;
  readonly status: WhatsappAccountStatus;
  readonly botEnabled: boolean;
  readonly lastHealthCheckAt: Date | null;
  readonly updatedAt: Date;

  constructor(props: WhatsappAccountProps) {
    this.id = props.id;
    this.tenantId = props.tenantId;
    this.wabaId = props.wabaId;
    this.phoneNumberId = props.phoneNumberId;
    this.displayPhoneNumber = props.displayPhoneNumber;
    this.encryptedAccessToken = props.encryptedAccessToken;
    this.status = props.status;
    this.botEnabled = props.botEnabled;
    this.lastHealthCheckAt = props.lastHealthCheckAt;
    this.updatedAt = props.updatedAt;
  }
}
