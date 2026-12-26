import type {
  Professional,
  ProfessionalServiceLink,
  TimeOffEntry,
  WorkingHourEntry,
} from '../entities';

export const STAFF_REPOSITORY = Symbol('STAFF_REPOSITORY');

export interface CreateProfessionalRecordInput {
  tenantId: string;
  name: string;
  bio: string | null;
  photoUrl: string | null;
  active: boolean;
  sortOrder: number;
}

export interface UpdateProfessionalRecordInput {
  name?: string;
  bio?: string | null;
  photoUrl?: string | null;
  active?: boolean;
  sortOrder?: number;
}

export interface ReplaceProfessionalServiceItem {
  serviceId: string;
  durationOverrideMin: number | null;
  priceOverrideCents: number | null;
}

export interface ReplaceWorkingHourItem {
  weekday: number;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
}

export interface CreateTimeOffRecordInput {
  tenantId: string;
  professionalId: string;
  startsAt: Date;
  endsAt: Date;
  reason: string | null;
}

export interface StaffRepository {
  findAllProfessionals(
    tenantId: string,
    includeInactive: boolean,
  ): Promise<Professional[]>;
  findProfessionalById(
    tenantId: string,
    professionalId: string,
  ): Promise<Professional | null>;
  createProfessional(input: CreateProfessionalRecordInput): Promise<Professional>;
  updateProfessional(
    tenantId: string,
    professionalId: string,
    input: UpdateProfessionalRecordInput,
  ): Promise<Professional>;
  replaceProfessionalServices(
    tenantId: string,
    professionalId: string,
    items: readonly ReplaceProfessionalServiceItem[],
  ): Promise<ProfessionalServiceLink[]>;
  replaceWorkingHours(
    tenantId: string,
    professionalId: string,
    items: readonly ReplaceWorkingHourItem[],
  ): Promise<WorkingHourEntry[]>;
  listTimeOffs(
    tenantId: string,
    professionalId: string,
    range?: { from?: Date; to?: Date },
  ): Promise<TimeOffEntry[]>;
  createTimeOff(input: CreateTimeOffRecordInput): Promise<TimeOffEntry>;
  deleteTimeOff(
    tenantId: string,
    professionalId: string,
    timeOffId: string,
  ): Promise<boolean>;
}
