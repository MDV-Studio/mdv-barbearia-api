import type { BotHandoffStatus, BotState } from '../enums';
import type { BotSessionContext } from '../interfaces';

export interface BotSessionProps {
  id: string;
  tenantId: string;
  phoneE164: string;
  customerId: string | null;
  state: BotState;
  context: BotSessionContext;
  handoffStatus: BotHandoffStatus;
  handoffRequestedAt: Date | null;
  handoffResolvedByUserId: string | null;
  lastInteractionAt: Date;
  expiresAt: Date;
}

export class BotSession {
  readonly id: string;
  readonly tenantId: string;
  readonly phoneE164: string;
  readonly customerId: string | null;
  readonly state: BotState;
  readonly context: BotSessionContext;
  readonly handoffStatus: BotHandoffStatus;
  readonly handoffRequestedAt: Date | null;
  readonly handoffResolvedByUserId: string | null;
  readonly lastInteractionAt: Date;
  readonly expiresAt: Date;

  constructor(props: BotSessionProps) {
    this.id = props.id;
    this.tenantId = props.tenantId;
    this.phoneE164 = props.phoneE164;
    this.customerId = props.customerId;
    this.state = props.state;
    this.context = props.context;
    this.handoffStatus = props.handoffStatus;
    this.handoffRequestedAt = props.handoffRequestedAt;
    this.handoffResolvedByUserId = props.handoffResolvedByUserId;
    this.lastInteractionAt = props.lastInteractionAt;
    this.expiresAt = props.expiresAt;
  }

  isInHumanHandoff(): boolean {
    return this.handoffStatus === 'human_handoff';
  }
}
