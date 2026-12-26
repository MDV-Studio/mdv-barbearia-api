ALTER TABLE "external_bank_accounts"
ADD COLUMN IF NOT EXISTS "pix_key_encrypted" TEXT,
ADD COLUMN IF NOT EXISTS "beneficiary_name" TEXT,
ADD COLUMN IF NOT EXISTS "beneficiary_city" TEXT;
