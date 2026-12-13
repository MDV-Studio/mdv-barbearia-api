export interface TimeOffEntryProps {
  id: string;
  tenantId: string;
  professionalId: string;
  startsAt: Date;
  endsAt: Date;
  reason: string | null;
  createdAt: Date;
}

export class TimeOffEntry {
  readonly id: string;
  readonly tenantId: string;
  readonly professionalId: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly reason: string | null;
  readonly createdAt: Date;

  constructor(props: TimeOffEntryProps) {
    this.id = props.id;
    this.tenantId = props.tenantId;
    this.professionalId = props.professionalId;
    this.startsAt = props.startsAt;
    this.endsAt = props.endsAt;
    this.reason = props.reason;
    this.createdAt = props.createdAt;
  }
}
