# 02 — Regras de Negócio (RN01–RN32)

Todas as regras abaixo são **invariantes de domínio** aplicadas obrigatoriamente no backend (`apps/api`) e no motor compartilhado (`packages/shared`). O frontend apenas reflete e exibe os resultados.

---

## 1. Agenda e Disponibilidade

- **RN01 (Anti-overbooking):** Um profissional não pode ter dois atendimentos sobrepostos nos status `hold`, `confirmed` ou `in_progress`. Garantido por constraint `EXCLUDE USING gist` no PostgreSQL (não apenas por validação em memória).
- **RN02 (Cálculo de disponibilidade):** Considera duração total dos serviços selecionados, expediente semanal do profissional, intervalos (almoço), bloqueios/folgas (`time_off`), agendamentos ativos, antecedência mínima (`min_notice_minutes`) e janela máxima (`max_advance_days`).
- **RN03 (Hold de checkout):** O horário em `hold` fica bloqueado para outros clientes até `hold_expires_at` (padrão 10 minutos; configurável por tenant). Ao expirar sem pagamento confirmado, um job libera o horário (`status = expired`) e cancela a cobrança no PSP.
- **RN04 (Fuso horário):** Todas as datas e horas são armazenadas em **UTC** (`timestamptz`) e convertidas para o fuso da barbearia na exibição e no cálculo de expediente/caixa (padrão `America/Maceio`).

---

## 2. Preço, Promoção e Desconto de Antecipação

- **RN05 (Elegibilidade do desconto):** O desconto de antecipação só existe para **pagamento integral antecipado online** (`payment_mode = prepaid_full` e `channel = online_psp`) confirmado pelo PSP. Sinal (`deposit`), pagamento no local (`on_site`), QR Pix de balcão, maquineta, Pix avulso e dinheiro **nunca** recebem desconto de antecipação automático (D2).
- **RN06 (Herança por serviço):** O percentual de desconto de antecipação é configurado por serviço:
  - `inherit`: usa `tenant_settings.default_prepay_discount_percent` (ou `prepay_discount_pix_percent` quando método for Pix e estiver preenchido);
  - `custom`: usa `services.prepay_discount_percent`;
  - `none` ou valor `0`/nulo: sem desconto.
- **RN07 (Ordem determinística de cálculo por item):**
  1. Se existir promoção ou combo ativo aplicável ao item → usa o preço promocional, `discount_cents = 0`, motivo `PROMO_ATIVA` (D4: não acumula).
  2. Senão, se `payment_mode == prepaid_full`, `channel == online_psp`, método de pagamento está na lista de elegíveis do tenant e percentual > 0 → `discount_cents = floor(price_gross_cents * percent / 100)` e `price_net_cents = price_gross_cents - discount_cents`.
  3. Senão → `price_net_cents = price_gross_cents`, `discount_cents = 0`, motivo explícito (`MODO_NAO_ELEGIVEL`, `METODO_NAO_ELEGIVEL` ou `SEM_DESCONTO_CONFIGURADO`).
- **RN08 (Carrinho misto):** Em carrinho com um serviço promocional e outro normal, o desconto de antecipação incide **apenas nos itens sem promoção**, exibindo o detalhamento linha a linha.
- **RN09 (Fonte de verdade no backend):** Todo cálculo monetário ocorre exclusivamente no backend. Qualquer valor monetário enviado pelo frontend é ignorado.
- **RN10 (Snapshot imutável):** Preço bruto, promoção, percentual, desconto e valor líquido são congelados em `appointment_items` no momento da criação (ou da adição do serviço extra). Mudanças futuras no catálogo nunca alteram agendamentos passados ou existentes.
- **RN11 (Aritmética em centavos):** Todos os valores monetários são inteiros em **centavos** (`int`). Arredondamento do desconto é sempre **para baixo** (`Math.floor`), registrado no snapshot.

---

## 3. Pagamento Online, Cancelamento e Remarcação

- **RN12 (Pagamento tardio após expiração):** Se o PSP confirmar um pagamento após o `hold` já ter expirado:
  - Verifica-se imediatamente se o horário ainda está livre; se estiver e a configuração do tenant permitir, reativa a reserva para `confirmed`;
  - Caso o horário já tenha sido ocupado, dispara estorno automático no PSP (ou marca para realocação manual, conforme configuração do tenant) e notifica o dono e o cliente.
- **RN13 (Base de estorno):** Cancelamento dentro do prazo (`cancel_deadline_hours`) estorna o valor **efetivamente pago** (já com o desconto aplicado). Fora do prazo, aplica-se `late_cancel_policy` (`retain_full`, `retain_partial`, `refund`).
- **RN14 (Remarcação):** Na remarcação, o pagamento e o desconto originais são preservados. Se o cliente trocar por serviço mais caro, cobra-se apenas a diferença **sem desconto retroativo**; se for mais barato, o estorno parcial ou crédito segue a política do tenant.
- **RN15 (Custo do desconto e split):** O desconto de antecipação é integralmente absorvido pela barbearia. A taxa da plataforma (quando ativada) incide somente sobre o valor efetivamente pago online via PSP.
- **RN16 (Idempotência de webhooks e cobranças):** Todo webhook recebido é registrado em `webhook_events` com chave única `(provider, event_id)`. Eventos repetidos são ignorados sem duplicar pagamento, saldo ou mensagens.

---

## 4. Mensagens, WhatsApp e Privacidade

- **RN17 (Janela de 24h da Meta):** Mensagens iniciadas pela barbearia fora da janela de 24h da última interação do cliente só podem usar templates aprovados pela Meta.
- **RN18 (Opt-in e Opt-out LGPD):** Lembretes e campanhas só são enviados para clientes com `whatsapp_opt_in = true` (opt-in explícito e datado). Ao receber palavra-chave de saída (ex.: `SAIR` / `PARAR`), `whatsapp_opt_in` vira `false` imediatamente e `opt_out_at` é gravado.
- **RN19 (Segredos criptografados):** Tokens OAuth e chaves de integração (PSP, WhatsApp, Smart POS, Google Calendar) são criptografados em repouso (AES-256-GCM) e nunca expostos em logs ou respostas de API.

---

## 5. PDV, Maquinetas (POS), Pix Avulso, Dinheiro e Caixa *(Novas Regras)*

- **RN20 (Separação entre Status da Reserva e Status Financeiro):**
  - O `appointments.status` (`hold`, `confirmed`, `in_progress`, `completed`, `no_show`, `cancelled`, `expired`) controla o **estado operacional da agenda**.
  - O `appointments.financial_status` (`unpaid`, `partially_paid`, `pending_review`, `paid`, `refunded`, `partially_refunded`) é **derivado da soma dos pagamentos vinculados** ao atendimento:
    - `paid_total_cents`: soma dos pagamentos com `status = paid` (incluindo `pending_review`? **NÃO** para status totalmente conciliado — se o total pago já cobre `total_net_cents`, mas existe algum pagamento `pending_review`, o `financial_status` fica `pending_review` até o dono conferir; quando todos estiverem `auto_reconciled` ou `reconciled`, fica `paid`).
    - Se `0 < paid_total_cents < total_net_cents` → `partially_paid`.
    - Se `paid_total_cents == 0` → `unpaid`.
- **RN21 (Conclusão do atendimento e pendência financeira):**
  - Um atendimento pode ser marcado como `completed` mesmo com `financial_status = unpaid` (ex.: cliente ainda vai pagar na recepção) ou `pending_review` (Pix avulso aguardando conferência), mas o painel **destaca visualmente o alerta de pendência financeira** para que nenhum atendimento fique sem baixa.
  - O dono pode opcionalmente ativar o bloqueio "exigir pagamento registrado antes de concluir" no `tenant_settings`.
- **RN22 (Pagamento misto / dividido):**
  - Um agendamento/comanda pode ter `1..N` registros em `payments` de canais e métodos diferentes.
  - A soma dos pagamentos com status `paid` não pode exceder `total_net_cents` do agendamento, **exceto** em pagamentos em dinheiro onde o cliente entrega valor maior para receber troco: nesse caso, `gross_cents` registra o valor quitado na comanda, `cash_tendered_cents` registra o valor entregue e `cash_change_cents = cash_tendered_cents - gross_cents`.
- **RN23 (Serviços extras na cadeira e Walk-in):**
  - Adicionar um serviço extra após o agendamento cria uma nova linha em `appointment_items` com `is_extra = true`, recalculando `total_gross_cents` e `total_net_cents` do agendamento **sem alterar** o preço/desconto das linhas originais.
  - Se o agendamento original já havia sido pago antecipadamente (ex.: R\$ 45 com desconto) e o cliente adicionou sobrancelha (R\$ 15) na cadeira, o `financial_status` passa automaticamente de `paid` para `partially_paid`, cobrando apenas o saldo restante (R\$ 15, sem desconto de antecipação) no local.
  - Atendimentos `walk_in` (`source = walk_in`) não exigem hold nem janela de antecedência mínima, mas ainda respeitam auditoria e vínculo de profissional/caixa.
- **RN24 (Desconto manual / cortesia no balcão):**
  - Desconto manual ou cortesia no local exige permissão explícita (padrão: somente `owner`, ou `reception` se habilitado com teto máximo configurável), requer motivo preenchido e gera entrada obrigatória em `audit_logs`.
- **RN25 (Taxas reais vs estimadas em Maquinetas):**
  - Em `online_psp`, `balcao_psp_pix` e `pos_integrated` (Smart POS Fase 2), a taxa gravada em `psp_fee_cents` vem do provedor (`fee_source = provider_actual`).
  - Em `pos_manual` (maquineta comum sem integração), o backend aplica automaticamente a regra vigente em `pos_fee_rules` correspondente à `(pos_terminal_id, method, installments)`, gravando `fee_source = estimated_profile` e calculando `net_cents = gross_cents - psp_fee_cents`.
  - Alterar futuramente a taxa da maquininha **não recalcula** pagamentos passados (snapshot de taxa preservado).
- **RN26 (Pix Avulso — Nubank / conta externa — e Conferência):**
  - Todo pagamento em `channel = manual_direct_pix` deve referenciar uma `external_bank_accounts` ativa do tenant (ex.: "Nubank PJ").
  - Se registrado por `owner` → entra diretamente como `reconciliation_status = reconciled` (dono já está vendo o celular/extrato).
  - Se registrado por `professional` ou `reception` → entra como `reconciliation_status = pending_review`, aparecendo na fila de conferência do dono.
  - Ao conferir no extrato, o dono marca como `reconciled` (aprovado) ou `divergent` (com observação obrigatória + log de auditoria).
- **RN27 (QR Code Pix de Balcão via PSP):**
  - Quando o cliente escolhe Pix no local e a barbearia possui conta PSP aprovada, o sistema oferece prioritariamente o botão **"Gerar QR Pix no Balcão"** (`channel = balcao_psp_pix`).
  - Esse QR Code não aplica desconto de antecipação (RN05), tem expiração curta (padrão 15 min) e, ao ser pago pelo cliente (de qualquer banco, inclusive Nubank), é conciliado automaticamente via webhook (`reconciliation_status = auto_reconciled`).
- **RN28 (Sessão de Caixa Diária):**
  - Pagamentos presenciais em dinheiro (`channel = cash_register`) exigem uma `cash_sessions` com `status = open` para o tenant (se não houver, o sistema oferece abrir o caixa em 1 toque informando o fundo de troco).
  - Não pode haver duas sessões de caixa abertas simultaneamente para o mesmo caixa/tenant no MVP.
  - O fechamento do caixa (`status = closed`) congela o resumo esperado por canal/método, registra o valor físico contado em dinheiro, calcula automaticamente a quebra/sobra (`cash_difference_cents = counted_cash_cents - expected_cash_cents`) e grava em `audit_logs`.
- **RN29 (Smart POS Cloud-to-Terminal — Contrato da Fase 2):**
  - Ao cobrar em uma maquineta `cloud_integrated`, o sistema cria uma `pos_payment_intents` com `idempotency_key` único, envia o valor exato (em centavos) via `PosProvider` e bloqueia nova cobrança simultânea no mesmo terminal até conclusão, cancelamento ou timeout (padrão 120 s).
  - Somente o webhook autenticado do provedor (ou consulta ativa de fallback idempotente) pode marcar o pagamento Smart POS como `paid`.
- **RN30 (Estorno de Pagamento Presencial):**
  - Estorno de pagamento `online_psp` ou `balcao_psp_pix` é disparado na API do PSP.
  - Estorno de pagamento presencial (`pos_manual`, `manual_direct_pix`, `cash_register`) é restrito ao `owner`, registra motivo em `refunds` + `audit_logs`, e quando for em dinheiro com caixa aberto gera automaticamente um movimento de saída (`cash_out_refund`) na sessão de caixa.
- **RN31 (Base de Cálculo de Comissões — Fase 2):**
  - O dono configura no `tenant_settings` se a comissão do barbeiro incide sobre o valor **bruto** (`price_net_cents` do serviço após desconto/promoção) ou **líquido após taxas** de PSP/maquineta.
  - Serviços pagos via Pix avulso só entram no relatório de comissão liberada após `reconciliation_status IN ('auto_reconciled', 'reconciled')` (ou conforme opção do dono).
- **RN32 (Segurança contra Fraude de Comprovante):**
  - Pagamentos `manual_direct_pix` nunca disparam liberação automática de comissão nem fecham o caixa como "100% conferido" enquanto houver itens em `pending_review`. O fechamento de caixa alerta explicitamente a quantidade e soma de Pix avulsos não conferidos.
