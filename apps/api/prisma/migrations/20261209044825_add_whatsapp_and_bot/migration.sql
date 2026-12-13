-- CreateEnum
CREATE TYPE "WhatsappAccountStatus" AS ENUM ('disconnected', 'connected', 'error');

-- CreateEnum
CREATE TYPE "MessageTemplateStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "MessageDirection" AS ENUM ('outbound', 'inbound');

-- CreateEnum
CREATE TYPE "MessageType" AS ENUM ('template', 'text', 'interactive');

-- CreateEnum
CREATE TYPE "MessageDeliveryStatus" AS ENUM ('queued', 'sent', 'delivered', 'read', 'failed');

-- CreateEnum
CREATE TYPE "BotHandoffStatus" AS ENUM ('bot', 'human_handoff');

-- CreateTable
CREATE TABLE "whatsapp_accounts" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "waba_id" TEXT NOT NULL,
    "phone_number_id" TEXT NOT NULL,
    "display_phone_number" TEXT,
    "encrypted_access_token" TEXT NOT NULL,
    "status" "WhatsappAccountStatus" NOT NULL DEFAULT 'disconnected',
    "bot_enabled" BOOLEAN NOT NULL DEFAULT true,
    "last_health_check_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "whatsapp_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_templates" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "language_code" TEXT NOT NULL DEFAULT 'pt_BR',
    "meta_template_id" TEXT,
    "status" "MessageTemplateStatus" NOT NULL DEFAULT 'pending',
    "body_preview" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "message_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_logs" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "customer_id" UUID,
    "appointment_id" UUID,
    "direction" "MessageDirection" NOT NULL,
    "message_type" "MessageType" NOT NULL,
    "template_name" TEXT,
    "phone_e164" TEXT NOT NULL,
    "wa_message_id" TEXT,
    "status" "MessageDeliveryStatus" NOT NULL DEFAULT 'queued',
    "error_code" TEXT,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "message_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bot_sessions" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "phone_e164" TEXT NOT NULL,
    "customer_id" UUID,
    "state" TEXT NOT NULL DEFAULT 'IDLE',
    "context_json" JSONB NOT NULL DEFAULT '{}',
    "handoff_status" "BotHandoffStatus" NOT NULL DEFAULT 'bot',
    "handoff_requested_at" TIMESTAMPTZ,
    "handoff_resolved_by_user_id" UUID,
    "last_interaction_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "bot_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_accounts_tenant_id_key" ON "whatsapp_accounts"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_accounts_phone_number_id_key" ON "whatsapp_accounts"("phone_number_id");

-- CreateIndex
CREATE UNIQUE INDEX "message_templates_tenant_id_name_language_code_key" ON "message_templates"("tenant_id", "name", "language_code");

-- CreateIndex
CREATE UNIQUE INDEX "message_logs_wa_message_id_key" ON "message_logs"("wa_message_id");

-- CreateIndex
CREATE UNIQUE INDEX "message_logs_idempotency_key_key" ON "message_logs"("idempotency_key");

-- CreateIndex
CREATE INDEX "message_logs_tenant_id_appointment_id_idx" ON "message_logs"("tenant_id", "appointment_id");

-- CreateIndex
CREATE INDEX "message_logs_tenant_id_phone_e164_idx" ON "message_logs"("tenant_id", "phone_e164");

-- CreateIndex
CREATE INDEX "bot_sessions_tenant_id_handoff_status_idx" ON "bot_sessions"("tenant_id", "handoff_status");

-- CreateIndex
CREATE UNIQUE INDEX "bot_sessions_tenant_id_phone_e164_key" ON "bot_sessions"("tenant_id", "phone_e164");

-- AddForeignKey
ALTER TABLE "whatsapp_accounts" ADD CONSTRAINT "whatsapp_accounts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_templates" ADD CONSTRAINT "message_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_logs" ADD CONSTRAINT "message_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bot_sessions" ADD CONSTRAINT "bot_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
