BEGIN;

CREATE UNIQUE INDEX "appointments_tenant_id_id_key" ON "appointments"("tenant_id", "id");

CREATE TABLE "booking_idempotency" (
    "tenant_id" UUID NOT NULL,
    "operation" TEXT NOT NULL,
    "idempotency_key" UUID NOT NULL,
    "request_hash" TEXT NOT NULL,
    "appointment_id" UUID NOT NULL,
    "response" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_idempotency_pkey" PRIMARY KEY ("tenant_id", "operation", "idempotency_key"),
    CONSTRAINT "booking_idempotency_tenant_id_fkey"
      FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "booking_idempotency_tenant_id_appointment_id_fkey"
      FOREIGN KEY ("tenant_id", "appointment_id") REFERENCES "appointments"("tenant_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE
);

CREATE INDEX "booking_idempotency_tenant_id_appointment_id_idx"
ON "booking_idempotency"("tenant_id", "appointment_id");

ALTER TABLE "booking_idempotency" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "booking_idempotency" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "booking_idempotency"
USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

COMMIT;
