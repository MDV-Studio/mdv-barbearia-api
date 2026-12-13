# mdv-barbearia-api

Backend API SaaS multi-tenant para barbearias em **NestJS + Clean Architecture**: autenticação **JWT RS256 + RBAC**, agendamento anti-overbooking com **PostgreSQL RLS + `EXCLUDE USING gist`**, motor de preços puro em centavos, PDV/Caixa (maquinetas com perfil de taxas, QR Pix dinâmico no balcão, Pix avulso com conferência e dinheiro), filas **Redis + BullMQ** e integração oficial **WhatsApp Cloud API**.

## Estrutura do Projeto

- `packages/shared` — Enums de domínio, helpers monetários em centavos e motor de preços puro testado (`@mdv-barbearia-api/shared`).
- `apps/api` — Backend NestJS em Clean Architecture (`domain/`, `application/`, `infra/`, `presentation/`), Prisma/PostgreSQL + RLS + `EXCLUDE USING gist`, Zod (`BaseCommand` + `ApiSuccessResponse` / `ApiErrorResponse`), BullMQ e gateways (`PaymentProvider`, `PosProvider`, `MessagingProvider`).

## Como começar localmente

```bash
# 1. Copie as variáveis de ambiente e configure CORS_ORIGINS + chaves RS256
cp .env.example .env

# 2. Suba PostgreSQL 16 + Redis 7
npm run db:up

# 3. Instale as dependências
npm install

# 4. Aplique as migrações e gere o client Prisma
npx prisma migrate deploy --schema apps/api/prisma/schema.prisma
npm --workspace @mdv-barbearia-api/api run prisma:generate
npm test --workspaces

# 5. Inicie a API em desenvolvimento (http://localhost:3001/api/v1)
npm run dev
```

Com o banco local migrado e as credenciais padrão do Compose, execute o teste
de isolamento como abaixo. O script prepara os dados com o administrador local,
testa as políticas com um papel sem `SUPERUSER` e sem `BYPASSRLS` e reverte
os dados e o papel ao final.

```powershell
Get-Content -Raw apps/api/test/integration/staff-rls.sql | docker compose exec -T postgres psql -X -v ON_ERROR_STOP=1 -U barber -d mdv_barbearia_api
```

### Integração HTTP de clientes e agenda

Use um banco PostgreSQL descartável com as migrações aplicadas e uma base Redis
dedicada aos testes. Configure as duas URLs e rode a suíte da API.

```powershell
$env:SCHEDULING_TEST_DATABASE_URL = '<url-postgresql-do-banco-descartavel>'
$env:SCHEDULING_TEST_REDIS_URL = '<url-redis-da-base-de-teste>'
npm test -w @mdv-barbearia-api/api
```

O teste sobe a API em uma porta local aleatória. Ele cobre RBAC, consentimento,
concorrência, idempotência, comanda, expiração pelo worker BullMQ e o fluxo
público de cotação, reserva e consulta de status. O OTP e o chatbot passam pelos
workers BullMQ e recebem respostas simuladas da Meta. Para rodar a API com um
papel PostgreSQL sem `BYPASSRLS`, informe a URL desse papel em
`SCHEDULING_TEST_APP_DATABASE_URL`. A URL original continua sendo usada para
preparar e verificar os dados de teste.

Para executar também as pastas da agenda e da reserva pública da collection,
informe em `SCHEDULING_TEST_NEWMAN_PATH` o caminho para uma instalação local do
módulo `newman` antes de rodar a suíte.

### Recuperação de senha da equipe

Configure `PASSWORD_RESET_SMTP_URL`, `PASSWORD_RESET_EMAIL_FROM` e
`PASSWORD_RESET_PANEL_URL` para habilitar os e-mails. Use `smtps://` para
TLS implícito ou `smtp://` para STARTTLS. A URL do painel aponta para a tela
que lê `tenantSlug` e `token` do fragmento e envia esses valores, junto da nova
senha, ao endpoint de confirmação. Com as três variáveis vazias, o pedido
continua com resposta genérica e o envio fica desativado.

O teste de integração valida o link e a revogação por meio de um transporte
SMTP simulado. Nenhum e-mail é enviado durante o teste.
