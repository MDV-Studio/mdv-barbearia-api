CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE appointments
DROP CONSTRAINT IF EXISTS appointments_no_overlap;

ALTER TABLE appointments
ADD CONSTRAINT appointments_no_overlap
EXCLUDE USING gist (
  tenant_id WITH =,
  professional_id WITH =,
  tstzrange(starts_at, ends_at, '[)') WITH &&
)
WHERE (status IN ('hold', 'confirmed', 'in_progress'));

CREATE UNIQUE INDEX IF NOT EXISTS cash_sessions_one_open_per_tenant
ON cash_sessions (tenant_id)
WHERE (status = 'open');

DO $$
DECLARE
  tbl text;
  business_tables text[] := ARRAY[
    'tenant_profiles',
    'tenant_settings',
    'users',
    'refresh_tokens',
    'user_invites',
    'password_reset_tokens',
    'otp_codes',
    'services',
    'professionals',
    'professional_services',
    'working_hours',
    'time_off',
    'customers',
    'appointments',
    'booking_idempotency',
    'appointment_items',
    'pos_terminals',
    'pos_fee_rules',
    'external_bank_accounts',
    'cash_sessions',
    'cash_movements',
    'payments',
    'pos_payment_intents',
    'audit_logs',
    'whatsapp_accounts',
    'message_templates',
    'message_logs',
    'bot_sessions'
  ];
BEGIN
  FOREACH tbl IN ARRAY business_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid);',
      tbl
    );
  END LOOP;
END $$;
