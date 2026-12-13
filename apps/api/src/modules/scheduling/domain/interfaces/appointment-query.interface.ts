export interface AppointmentQuery {
  startsBefore: string;
  endsAfter: string;
  professionalId?: string;
}
