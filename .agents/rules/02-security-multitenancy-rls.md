---
description: Isolamento multi-tenant (PostgreSQL RLS), autenticação, RBAC, criptografia de segredos, auditoria e LGPD.
---

# Regra 02 — Segurança, Multi-tenancy (RLS) e LGPD

## Isolamento Multi-Tenant (RLS Obrigatório)
- Toda tabela de negócio deve possuir `tenant_id uuid NOT NULL` com `ENABLE ROW LEVEL SECURITY` e `FORCE ROW LEVEL SECURITY`.
- Todo acesso ao banco autenticado por tenant (ou rota pública resolvida via `:slug`) deve executar dentro de uma transação/contexto que configura:
  ```sql
  SELECT set_config('app.tenant_id', $1, true);
  ```
- Nunca confie em `tenantId` vindo do corpo da requisição em rotas `/admin/*`; extraia sempre do JWT validado.
- Webhooks (`/webhooks/*`) identificam o tenant apenas a partir do registro confiável (`provider_payment_id`, `provider_account_id` ou `wa_phone_number_id`), nunca por query string não assinada.

## Autenticação e RBAC
- Senhas com **Argon2id** (ou bcrypt >= 12 rounds se Argon2 indisponível).
- Access token JWT curto (15 min) + Refresh token com rotação e revogação em banco.
- OTP de cliente (6 dígitos): armazenar apenas hash (`code_hash`), expiração curta (5–10 min), limite rígido de tentativas (ex.: 5) e rate limit por telefone + IP.
- Perfis (`owner`, `professional`, `reception`):
  - `professional` só enxerga a própria agenda e os próprios atendimentos/comissões.
  - `professional` só pode registrar pagamentos presenciais se `users.can_register_payments = true`.
  - Aprovação/divergência de Pix avulso (`reconciliation`), configuração de maquinetas/taxas, descontos manuais acima do limite e estornos são **exclusivos do `owner`**.

## Segredos, Logs e Auditoria
- Tokens OAuth e chaves de API de PSP, Smart POS, WhatsApp e Google Calendar devem ser criptografados em repouso com **AES-256-GCM** usando chave de ambiente/KMS.
- Jamais logue senhas, JWTs, códigos OTP, tokens OAuth, chaves privadas ou payload bruto sensível de cartão.
- Toda ação financeira sensível deve gravar em `audit_logs` (`before`, `after`, `user_id`, `action`, `entity`, `entity_id`):
  - alteração de preço/desconto de serviço ou taxa de maquineta;
  - aplicação de desconto manual/cortesia;
  - estorno online ou presencial;
  - aprovação ou sinalização de divergência em Pix avulso;
  - abertura/sangria/suprimento/fechamento de caixa.

## LGPD e Mensageria
- Checkbox de `whatsapp_opt_in` no checkout deve iniciar **desmarcado** por padrão, salvando `opt_in_at` e `opt_in_source`.
- Mensagem recebida com `SAIR` / `PARAR` desativa `whatsapp_opt_in` imediatamente e registra `opt_out_at`.
- Comprovantes enviados no PDV (ex.: print de Pix avulso) devem ficar em bucket privado com acesso apenas via URL assinada de curta duração.
