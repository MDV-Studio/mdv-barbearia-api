CREATE TABLE IF NOT EXISTS "coupons" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "title" TEXT,
  "color" TEXT NOT NULL DEFAULT 'wine',
  "kind" TEXT NOT NULL,
  "value" INTEGER NOT NULL,
  "starts_at" TIMESTAMPTZ NOT NULL,
  "ends_at" TIMESTAMPTZ NOT NULL,
  "service_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "max_uses" INTEGER,
  "uses" INTEGER NOT NULL DEFAULT 0,
  "discount_given_cents" INTEGER NOT NULL DEFAULT 0,
  "once_per_customer" BOOLEAN NOT NULL DEFAULT true,
  "paused" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "coupons_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "coupons_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "coupons_tenant_id_code_key" ON "coupons"("tenant_id", "code");
CREATE INDEX IF NOT EXISTS "coupons_tenant_id_ends_at_idx" ON "coupons"("tenant_id", "ends_at");
