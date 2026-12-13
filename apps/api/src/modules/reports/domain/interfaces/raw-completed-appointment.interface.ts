export interface RawCompletedAppointmentItem {
  serviceId: string;
  serviceName: string;
  priceGrossCents: number;
  priceNetCents: number;
}

export interface RawCompletedAppointment {
  id: string;
  customerId: string | null;
  professionalId: string;
  startsAt: Date;
  totalGrossCents: number;
  totalDiscountCents: number;
  manualDiscountCents: number;
  items: RawCompletedAppointmentItem[];
}
