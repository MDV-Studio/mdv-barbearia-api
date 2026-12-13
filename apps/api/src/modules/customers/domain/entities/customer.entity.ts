export interface Customer {
  id: string;
  name: string;
  phoneE164: string;
  email: string | null;
  birthday: string | null;
  notes: string | null;
  whatsappOptIn: boolean;
  optInAt: string | null;
  optOutAt: string | null;
  optInSource: string | null;
}
