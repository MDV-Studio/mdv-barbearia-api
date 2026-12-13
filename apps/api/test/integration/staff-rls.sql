BEGIN;

CREATE ROLE staff_rls_test NOSUPERUSER NOBYPASSRLS NOLOGIN;
GRANT USAGE ON SCHEMA public TO staff_rls_test;
GRANT SELECT, INSERT, UPDATE ON time_off TO staff_rls_test;
GRANT SELECT ON booking_idempotency TO staff_rls_test;

INSERT INTO tenants (id, name, slug, updated_at) VALUES
  ('dce4eea3-d817-4bd0-b696-300e4a979031', 'RLS Test A', 'staff-rls-test-a', now()),
  ('dce4eea3-d817-4bd0-b696-300e4a979032', 'RLS Test B', 'staff-rls-test-b', now());

INSERT INTO professionals (id, tenant_id, name, updated_at) VALUES
  ('40abc533-ba5e-4277-b7e8-f7dd542a5be1', 'dce4eea3-d817-4bd0-b696-300e4a979031', 'Professional A', now()),
  ('40abc533-ba5e-4277-b7e8-f7dd542a5be2', 'dce4eea3-d817-4bd0-b696-300e4a979032', 'Professional B', now());

INSERT INTO time_off (id, tenant_id, professional_id, starts_at, ends_at) VALUES
  ('c232d8f6-ca89-4847-b8bd-aaca8b767db1', 'dce4eea3-d817-4bd0-b696-300e4a979031', '40abc533-ba5e-4277-b7e8-f7dd542a5be1', now(), now() + interval '1 hour'),
  ('c232d8f6-ca89-4847-b8bd-aaca8b767db2', 'dce4eea3-d817-4bd0-b696-300e4a979032', '40abc533-ba5e-4277-b7e8-f7dd542a5be2', now(), now() + interval '1 hour');

INSERT INTO appointments (id, tenant_id, professional_id, starts_at, ends_at, total_gross_cents, total_net_cents, updated_at) VALUES
  ('e9e49b8f-8568-432c-a8e6-0e8abb86d8a1', 'dce4eea3-d817-4bd0-b696-300e4a979031', '40abc533-ba5e-4277-b7e8-f7dd542a5be1', now(), now() + interval '1 hour', 5000, 5000, now()),
  ('e9e49b8f-8568-432c-a8e6-0e8abb86d8a2', 'dce4eea3-d817-4bd0-b696-300e4a979032', '40abc533-ba5e-4277-b7e8-f7dd542a5be2', now(), now() + interval '1 hour', 5000, 5000, now());

INSERT INTO booking_idempotency (tenant_id, operation, idempotency_key, request_hash, appointment_id, response) VALUES
  ('dce4eea3-d817-4bd0-b696-300e4a979031', 'admin', 'e76e99ec-57e7-45fa-9d88-a6722ccd08c1', 'admin-a', 'e9e49b8f-8568-432c-a8e6-0e8abb86d8a1', '{}'),
  ('dce4eea3-d817-4bd0-b696-300e4a979031', 'public', 'e76e99ec-57e7-45fa-9d88-a6722ccd08c1', 'public-a', 'e9e49b8f-8568-432c-a8e6-0e8abb86d8a1', '{}'),
  ('dce4eea3-d817-4bd0-b696-300e4a979032', 'admin', 'e76e99ec-57e7-45fa-9d88-a6722ccd08c1', 'admin-b', 'e9e49b8f-8568-432c-a8e6-0e8abb86d8a2', '{}');

DO $$
BEGIN
  BEGIN
    INSERT INTO booking_idempotency (tenant_id, operation, idempotency_key, request_hash, appointment_id, response)
    VALUES ('dce4eea3-d817-4bd0-b696-300e4a979031', 'admin', 'e76e99ec-57e7-45fa-9d88-a6722ccd08c1', 'duplicate', 'e9e49b8f-8568-432c-a8e6-0e8abb86d8a1', '{}');
    RAISE EXCEPTION 'Duplicate idempotency scope was accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO booking_idempotency (tenant_id, operation, idempotency_key, request_hash, appointment_id, response)
    VALUES ('dce4eea3-d817-4bd0-b696-300e4a979031', 'admin', 'e76e99ec-57e7-45fa-9d88-a6722ccd08c2', 'cross-tenant', 'e9e49b8f-8568-432c-a8e6-0e8abb86d8a2', '{}');
    RAISE EXCEPTION 'Cross-tenant appointment reference was accepted';
  EXCEPTION WHEN foreign_key_violation THEN
    NULL;
  END;
END $$;

SET LOCAL ROLE staff_rls_test;
SET LOCAL app.tenant_id = '';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM time_off) THEN
    RAISE EXCEPTION 'Rows are visible without tenant context';
  END IF;
  IF EXISTS (SELECT 1 FROM booking_idempotency) THEN
    RAISE EXCEPTION 'Booking results are visible without tenant context';
  END IF;
END $$;

SET LOCAL app.tenant_id = 'dce4eea3-d817-4bd0-b696-300e4a979031';

DO $$
BEGIN
  IF (SELECT array_agg(id) FROM time_off) IS DISTINCT FROM
     ARRAY['c232d8f6-ca89-4847-b8bd-aaca8b767db1']::uuid[] THEN
    RAISE EXCEPTION 'Tenant A did not see exactly its own row';
  END IF;
  IF (SELECT array_agg(request_hash ORDER BY request_hash) FROM booking_idempotency)
     IS DISTINCT FROM ARRAY['admin-a', 'public-a'] THEN
    RAISE EXCEPTION 'Booking results are not isolated by tenant';
  END IF;

  UPDATE time_off SET reason = 'Cross-tenant update'
  WHERE id = 'c232d8f6-ca89-4847-b8bd-aaca8b767db2';
  IF FOUND THEN
    RAISE EXCEPTION 'Tenant A updated a row belonging to tenant B';
  END IF;

  BEGIN
    INSERT INTO time_off (id, tenant_id, professional_id, starts_at, ends_at)
    VALUES ('c232d8f6-ca89-4847-b8bd-aaca8b767db3', 'dce4eea3-d817-4bd0-b696-300e4a979032',
            '40abc533-ba5e-4277-b7e8-f7dd542a5be2', now(), now() + interval '1 hour');
    RAISE EXCEPTION 'Tenant A inserted a row for tenant B';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

SET LOCAL app.tenant_id = 'dce4eea3-d817-4bd0-b696-300e4a979032';

DO $$
BEGIN
  IF (SELECT array_agg(id) FROM time_off) IS DISTINCT FROM
     ARRAY['c232d8f6-ca89-4847-b8bd-aaca8b767db2']::uuid[] THEN
    RAISE EXCEPTION 'Tenant B did not see exactly its own row';
  END IF;
END $$;

ROLLBACK;
