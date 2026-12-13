export interface AvailabilityDay {
  workingHours: {
    startTime: string;
    endTime: string;
    breakStart: string | null;
    breakEnd: string | null;
  } | null;
  blocked: { startsAt: string; endsAt: string }[];
}
