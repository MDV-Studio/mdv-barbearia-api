BEGIN;

ALTER TABLE "tenants" ADD COLUMN "whatsapp_phone_number_id" TEXT;

DO $$
DECLARE
  routing_tenant_id uuid;
BEGIN
  FOR routing_tenant_id IN SELECT "id" FROM "tenants" LOOP
    PERFORM set_config('app.tenant_id', routing_tenant_id::text, true);
    UPDATE "tenants"
      SET "whatsapp_phone_number_id" = (
        SELECT "phone_number_id" FROM "whatsapp_accounts" WHERE "tenant_id" = routing_tenant_id
      )
      WHERE "id" = routing_tenant_id;
  END LOOP;
  PERFORM set_config('app.tenant_id', '', true);
END $$;

CREATE UNIQUE INDEX "tenants_whatsapp_phone_number_id_key" ON "tenants" ("whatsapp_phone_number_id");

COMMIT;
