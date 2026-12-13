export interface WorkingHourEntryProps {
  id: string;
  tenantId: string;
  professionalId: string;
  weekday: number;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
}

export class WorkingHourEntry {
  readonly id: string;
  readonly tenantId: string;
  readonly professionalId: string;
  readonly weekday: number;
  readonly startTime: string;
  readonly endTime: string;
  readonly breakStart: string | null;
  readonly breakEnd: string | null;

  constructor(props: WorkingHourEntryProps) {
    this.id = props.id;
    this.tenantId = props.tenantId;
    this.professionalId = props.professionalId;
    this.weekday = props.weekday;
    this.startTime = props.startTime;
    this.endTime = props.endTime;
    this.breakStart = props.breakStart;
    this.breakEnd = props.breakEnd;
  }
}
