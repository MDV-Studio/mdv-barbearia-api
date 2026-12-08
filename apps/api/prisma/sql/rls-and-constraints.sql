-- Aplicar após a migração inicial do Prisma (RF05, RN01, RN28)

-- 1. Extensão para constraint de exclusão por intervalo de tempo
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. Anti-overbooking garantido no banco (RN01)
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

-- 3. Apenas uma sessão de caixa aberta por tenant (RN28)
CREATE UNIQUE INDEX IF NOT EXISTS cash_sessions_one_open_per_tenant
ON cash_sessions (tenant_id)
WHERE (status = 'open');

-- 4. Row Level Security (RLS) em todas as tabelas de negócio (RF05)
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
    'customers',
    'appointments',
    'appointment_items',
    'pos_terminals',
    'pos_fee_rules',
    'external_bank_accounts',
    'cash_sessions',
    'cash_movements',
    'payments',
    'pos_payment_intents',
    'audit_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY business_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (tenant_id = current_setting(''app.tenant_id'', true)::uuid) WITH CHECK (tenant_id = current_setting(''app.tenant_id'', true)::uuid);',
      tbl
    );
  END LOOP;
END $$;
