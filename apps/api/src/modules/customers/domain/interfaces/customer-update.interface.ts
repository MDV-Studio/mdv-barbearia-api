export interface CustomerUpdate {
  name?: string;
  email?: string | null;
  birthday?: string | null;
  notes?: string | null;
  whatsappOptIn?: boolean;
}
