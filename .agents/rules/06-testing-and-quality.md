---
description: Padrões de qualidade, TypeScript strict, testes obrigatórios e disciplina de migrações no monorepo.
---

# Regra 06 — Testes, Qualidade e Migrações

## TypeScript e Lint
- `strict: true` obrigatório em todos os `tsconfig.json` (`apps/api`, `apps/web`, `packages/shared`).
- Proibido usar `any` implícito ou `as any` em lógica de domínio, preços, pagamentos ou auth.
- Validação de entrada obrigatória nas bordas HTTP (DTOs com `class-validator` ou `zod`) rejeitando propriedades desconhecidas (`whitelist: true`, `forbidNonWhitelisted: true`).

## Cobertura de Testes Obrigatória (Não Fazer Merge Sem)
1. **Motor de preços (`packages/shared`):**
   - Herança de desconto (`inherit`, `custom`, `none`), percentual específico de Pix vs padrão;
   - Exclusividade promoção/combo x desconto antecipado (D4);
   - Carrinho misto (1 item promocional + 1 item normal);
   - Bloqueio de desconto em `on_site`, `deposit` e `balcao_psp_pix`;
   - Arredondamento `Math.floor` em centavos para valores quebrados.
2. **Agenda e Disponibilidade (`scheduling`):**
   - Teste de integração contra PostgreSQL real validando que duas reservas concorrentes no mesmo slot resultam em 1 sucesso + 1 `409 SLOT_UNAVAILABLE` via `EXCLUDE USING gist`;
   - Expiração automática de `hold` liberando o horário;
   - Cálculo de slots respeitando expediente, intervalo de almoço, folga e fuso `America/Maceio`.
3. **Pagamentos, Maquinetas, Pix Avulso e Caixa (`payments`, `pos`, `cash-register`):**
   - Pagamento misto (ex.: maquininha + dinheiro com troco) fechando a comanda;
   - Acréscimo de serviço extra em reserva já paga online mudando `financial_status` para `partially_paid`;
   - Cálculo de taxa estimada de `pos_manual` via `pos_fee_rules` sem alterar pagamentos antigos quando a taxa muda;
   - Pix avulso lançado por barbeiro nascendo `pending_review` e passando a `paid` somente após aprovação do `owner`;
   - Idempotência de webhook (mesmo `event_id` recebido 2x não duplica pagamento nem evento);
   - Abertura e fechamento de `cash_sessions` com sangria, suprimento, estorno em dinheiro e cálculo de `cash_difference_cents`;
   - Isolamento multi-tenant RLS (tenant A jamais lê ou altera dados do tenant B).

## Banco de Dados e Migrações
- Nunca edite uma migração já aplicada em produção; crie sempre uma nova migração versionada.
- Toda nova tabela de negócio deve incluir na mesma migração: coluna `tenant_id`, índice apropriado, `ENABLE/FORCE ROW LEVEL SECURITY` e política `tenant_isolation_policy`.
