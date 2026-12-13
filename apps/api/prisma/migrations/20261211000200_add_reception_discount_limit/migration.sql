ALTER TABLE "tenant_settings"
ADD COLUMN "reception_manual_discount_limit_cents" INTEGER
CHECK ("reception_manual_discount_limit_cents" >= 0);
