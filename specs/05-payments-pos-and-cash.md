# 05 — Guia Técnico e Especificação: Pagamentos, Maquinetas (POS), Pix Avulso e Caixa

Este documento detalha **todos os cenários reais de recebimento de uma barbearia brasileira** e explica tecnicamente **como funciona a integração com maquinetas (POS)**, como lidar com **Pix avulso (Nubank e outros bancos)**, como fechar o **caixa diário** e como unificar a **visão de reserva + gerenciamento de pagamento**.

---

## 1. Matriz Completa dos 6 Cenários de Pagamento

| # | Cenário Real na Barbearia | `channel` | `method` | Desconto Antecipado? | Conciliação | Taxa (`fee_source`) | Disponível em |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1** | **Reserva Online Antecipada** (site/link) | `online_psp` | `pix` / `credit_card` | **Sim** (se integral e elegível) | `auto_reconciled` (Webhook PSP) | `provider_actual` | **MVP** |
| **2** | **QR Pix Dinâmico no Balcão** (gerado pelo painel via PSP) | `balcao_psp_pix` | `pix` | **Não** | `auto_reconciled` (Webhook PSP) | `provider_actual` | **MVP** |
| **3** | **Maquineta Comum** (Stone, Ton, PagBank, InfinitePay, SumUp, etc.) | `pos_manual` | `debit_card` / `credit_card` / `pix` | **Não** | `reconciled` (dono) ou conferido no lote do fechamento | `estimated_profile` (perfil da maquineta) | **MVP** |
| **4** | **Maquineta Smart POS Integrada** (Cloud-to-Terminal) | `pos_integrated` | `debit_card` / `credit_card` / `pix` | **Não** | `auto_reconciled` (Webhook POS) | `provider_actual` | **Fase 2** |
| **5** | **Pix Avulso** (chave estática direto no **Nubank**, Inter, etc.) | `manual_direct_pix` | `pix` | **Não** | `pending_review` (se barbeiro/recepção) → dono aprova | `none` | **MVP** |
| **6** | **Dinheiro em Espécie** | `cash_register` | `cash` | **Não** | `reconciled` no fechamento físico do caixa | `none` | **MVP** |

> **Regra de ouro:** O sistema **nunca força** a barbearia a trocar de maquineta para começar a usar o SaaS. No dia 1 (MVP), funciona com **qualquer maquineta** (cenário 3), incentiva o **QR Pix automático de balcão** (cenário 2) e mantém controle auditado sobre **Pix avulso** (cenário 5) e **dinheiro** (cenário 6).

---

## 2. Como Funciona a Conexão com Maquinetas (POS) no Brasil

### Por que não dá para "conectar em qualquer maquineta"?
Cada adquirente (Stone, Mercado Pago, PagBank, Cielo, Rede, InfinitePay, SumUp) possui protocolo fechado e hardware diferente. Existem **4 arquiteturas possíveis** no mercado — e apenas 2 fazem sentido para um SaaS de barbearias:

### Arquitetura A — Maquineta Manual com Perfil de Taxas (MVP — Universal)
- **Como funciona:** Não há cabo nem API com a máquina. O barbeiro digita o valor na maquininha comum da barbearia, o cliente paga (cartão ou Pix na máquina) e o barbeiro toca em **"Maquineta → Débito / Crédito / Pix máquina"** no painel.
- **Diferencial técnico do nosso sistema:** Como o dono cadastrou a máquina (`pos_terminals`) e suas taxas (`pos_fee_rules`), o sistema já calcula o **líquido real estimado** (ex.: R\$ 50,00 no crédito à vista com taxa 3,49% = R\$ 1,75 de taxa → R\$ 48,25 líquido), registra o prazo de recebimento (`D+1` / `D+30`) e agrupa o total por máquina no fechamento do dia para o dono bater em 10 segundos com o resumo da maquininha.

### Arquitetura B — Smart POS *Cloud-to-Terminal* via REST + Webhook (Fase 2 — Recomendada!)
É a forma moderna, sem cabo, sem instalar servidor local na barbearia e totalmente compatível com um **Webapp PWA (Next.js + NestJS)**:

```text
[Painel PWA no celular]
        │ 1. POST /admin/appointments/{id}/pos-charge (terminal_id, valor)
        ▼
[NestJS API — módulo pos]
        │ 2. Cria pos_payment_intent (idempotency_key)
        │ 3. POST na API Cloud do provedor (ex: Mercado Pago Point Orders API)
        ▼
[Nuvem do Provedor POS] ──── 4. Push 4G/Wi-Fi ────► [Maquineta Smart POS]
                                                    (tela acende sozinha com R$ 70,00)
                                                    (cliente aproxima cartão ou lê QR Pix)
[NestJS API — /webhooks/pos] ◄── 5. Webhook HTTP ── [Nuvem do Provedor POS]
        │ 6. Valida assinatura + idempotência
        │ 7. Marca payment = paid, fee = provider_actual, reconciliation = auto_reconciled
        ▼
[Painel PWA atualiza em tempo real via SSE/Polling]
```

**Exemplos reais de provedores com API Cloud-to-Terminal no Brasil:**
1. **Mercado Pago Point (Point Integration / Orders API):**
   - Funciona nas maquininhas Point Smart / Point Pro 2 em "modo PDV".
   - Integração 100% HTTP REST + OAuth2 + Webhook.
   - **Grande vantagem:** Se o Mercado Pago também for o PSP online, a barbearia faz **1 único onboarding** para receber online, QR Pix de balcão e Smart POS!
2. **Stone Connect / Pagar.me (Stone Smart POS):**
   - Envio de ordens de pagamento para terminais Android Stone/Pagar.me em nuvem com webhook de liquidação.
3. **PagBank Connect / PagSeguro Smart:**
   - Suporta integração em nuvem (dependendo do contrato comercial) ou SDK local (PlugPag).

**Requisitos para usar Cloud-to-Terminal:**
- A barbearia precisa ter uma maquineta compatível daquele provedor (Smart POS conectada ao Wi-Fi/4G).
- No painel do Barber SaaS, o dono clica em **"Conectar conta [Provedor]" (OAuth2)**, o backend chama `PosProvider.listTerminals()` e o dono vincula o terminal exibido (ex.: `PAX_A910__123456`) ao registro `pos_terminals`.
- **Fallback obrigatório:** Se a internet da maquininha cair ou der timeout (120 s), o botão de fallback permite cancelar a intent e registrar como `pos_manual` sem travar a fila do balcão!

### Arquitetura C — SDK / Deep Link Android na própria Maquineta (Não recomendada no MVP)
- Exige desenvolver e homologar um **app Android nativo** (ou wrapper) instalado *dentro* da própria maquininha Smart POS (ex.: Cielo LIO, Stone SDK, PlugPag Android).
- Alta fricção de certificação por fabricante. Só faz sentido se o produto crescer muito e oferecer "app de caixa rodando na própria máquina".

### Arquitetura D — TEF Tradicional (SiTef, PayGo, Cappta) (Fora de Escopo)
- Padrão de farmácias e supermercados: exige pinpad USB/Bluetooth ligado a um PC Windows/Android com agente local + contrato de TEF (~R\$ 80–150/mês por máquina) + homologação rigorosa.
- Inviável para barbearias pequenas/médias de bairro.

---

## 3. Como Resolver o Problema do "Pix Avulso no Nubank"

### A realidade técnica
- Contas pessoais e contas PJ comuns do **Nubank** (e da maioria dos bancos digitais de varejo) **não oferecem webhook aberto** para terceiros escutarem pagamentos recebidos numa chave Pix estática.
- Confiar apenas no print/comprovante na tela do celular do cliente é uma das maiores fontes de furo e fraude em barbearias (comprovante agendado/cancelado ou editado).

### A solução em 2 camadas no Barber SaaS

1. **Camada 1 — Substituir o "Pix avulso" pelo "QR Pix de Balcão" (sem atrito para o cliente):**
   - O cliente não liga se o QR Code veio do Nubank ou do Asaas/Mercado Pago — ele só abre o app do banco dele (Nubank, Caixa, Itaú...) e escaneia!
   - Na tela de cobrar o cliente no balcão, o botão principal de Pix é **"Gerar QR Pix (Baixa Automática)"** (`channel = balcao_psp_pix`).
   - O sistema gera o QR Code do valor exato restante via PSP, exibe na tela do celular do barbeiro/tablet da recepção, e em 2–5 segundos o webhook do PSP confirma automaticamente (`reconciliation_status = auto_reconciled`) com um aviso verde + som de confirmação.
   - **Custo:** Pix via PSP costuma ter taxa baixíssima (R\$ 0,00 a ~0,99% conforme PSP/negociação), muitas vezes menor que a dor de cabeça de conferir 30 Pix manuais no fim do dia.

2. **Camada 2 — Suporte realista e seguro ao "Pix Avulso" (quando o barbeiro realmente usar a chave do Nubank):**
   - Botão secundário: **"Pix Avulso / Direto (Nubank, etc.)"** (`channel = manual_direct_pix`).
   - O operador escolhe em qual conta cadastrada caiu (`external_account_id`, ex.: `"Nubank PJ"`), podendo anexar foto/print opcional do comprovante.
   - **Regra de confiança:**
     - Se lançado pelo **dono** → já entra como `reconciled`.
     - Se lançado por **barbeiro/recepção** → entra como `pending_review` (badge âmbar **"Conferir Pix"** na agenda e no painel financeiro).
   - **Tela "Conferir Pix do Dia" (1 toque):** No fim do turno, o dono abre o app do Nubank de um lado e a lista enxuta de Pix pendentes no Barber SaaS do outro (mostrando hora, cliente, valor e barbeiro), tocando em **✓ Confirmar** ou **✕ Divergente**.
   - **Evolução Fase 2/3:** Importação de extrato **OFX/CSV** do Nubank (Fase 2) ou **Open Finance** via agregador regulado (Fase 3) para cruzar automaticamente valor + horário e sugerir baixa em lote.

---

## 4. Fluxos de Comanda, Pagamento Misto e Walk-in

### 4.1 Acréscimo de serviço na cadeira (Cliente já pagou online!)
- **Exemplo:** Cliente agendou `Corte (R$ 50)` e pagou antecipado online com 10% OFF = `R$ 45,00` (`financial_status = paid`).
- Na cadeira, pediu `Sobrancelha (R$ 15)`.
- O barbeiro toca em **"+ Adicionar serviço"** no atendimento:
  - Insere linha em `appointment_items` com `is_extra = true`, `price_net_cents = 1500`, `discount_cents = 0` (`SERVICO_EXTRA_LOCAL`).
  - `appointments.total_net_cents` sobe de `4500` para `6000`; `paid_total_cents` continua `4500`.
  - `appointments.financial_status` muda automaticamente para `partially_paid` (Saldo restante: **R\$ 15,00**).
- Na saída, a recepção cobra apenas os **R\$ 15,00** (dinheiro, maquineta ou Pix). Quando quitado, volta para `paid`.

### 4.2 Pagamento Misto (Dividido)
- **Exemplo:** Comanda de `R$ 70,00`. Cliente paga `R$ 40,00` na maquineta Débito + `R$ 30,00` em dinheiro (entrega nota de R\$ 50 → troco R\$ 20).
- O backend cria **2 registros em `payments`** vinculados ao mesmo `appointment_id`:
  1. `method=debit_card`, `channel=pos_manual`, `gross_cents=4000`, `psp_fee_cents=80` (estimado 1,99%), `net_cents=3920`.
  2. `method=cash`, `channel=cash_register`, `gross_cents=3000`, `cash_tendered_cents=5000`, `cash_change_cents=2000`, `psp_fee_cents=0`, `net_cents=3000`.
- Total pago = `7000` == `total_net_cents` → `financial_status = paid`.

### 4.3 Atendimento Avulso (Walk-in)
- Cliente chegou sem reserva. No botão **"Novo Avulso / Balcão"**, seleciona profissional, serviço(s) e cliente (opcionalmente rápido por nome/WhatsApp).
- Cria `appointment` com `source = walk_in`, `payment_mode = on_site`, `status = in_progress` (ou direto `completed`), abrindo imediatamente a gaveta de recebimento.

---

## 5. Ciclo de Vida do Caixa Diário (`cash_sessions`)

1. **Abertura:** Dono ou recepção abre o caixa informando o fundo de troco inicial (`opening_float_cents`, ex.: R\$ 100,00).
2. **Operação do dia:**
   - Todo pagamento em `cash_register` entra automaticamente vinculado à `cash_session_id` aberta.
   - Pagamentos presenciais (`pos_manual`, `pos_integrated`, `balcao_psp_pix`, `manual_direct_pix`) também recebem `cash_session_id` (quando houver sessão aberta) para aparecerem consolidados no fechamento do turno.
   - Retiradas (`withdrawal`, ex.: compra de água/lâmina) e reforços de troco (`supply`) são registrados em `cash_movements`.
3. **Fechamento:**
   - Sistema calcula `expected_cash_cents = opening_float_cents + sum(cash_payments) + sum(supplies) - sum(withdrawals) - sum(cash_refunds)`.
   - Operador conta as cédulas na gaveta e informa `counted_cash_cents`.
   - Tela exibe o **Relatório de Fechamento de Turno**:
     - **Dinheiro:** Esperado vs Contado (Quebra/Sobra em R\$)
     - **Por Maquineta:** Ex.: `Stone Balcão: R$ 820,00 (14 vendas)` — para bater com o resumo da máquina
     - **QR Pix Balcão (PSP):** `R$ 340,00 (conciliado automaticamente)`
     - **Pix Avulso por Conta:** `Nubank PJ: R$ 190,00 (2 conferidos, 1 pendente de conferência ⚠️)`
     - **Pagamentos Online Antecipados atendidos hoje:** `R$ 450,00` (informativo, não entra na gaveta)

---

## 6. Máquinas de Estado (Visão Dupla)

### Estado da Reserva (`appointments.status`)
```text
(Online)   ──► hold ──(pago)──► confirmed ──► in_progress ──► completed
                 │                  ├──► no_show
                 ▼ (timeout)        └──► cancelled
              expired

(No local / Manual) ──► confirmed ──► in_progress ──► completed
(Walk-in)           ──► in_progress / completed
```

### Estado Financeiro da Comanda (`appointments.financial_status`)
```text
unpaid ──(pagamento parcial)──► partially_paid ──(saldo quitado)──► paid
  │                                  │                               │
  └──(quitado com Pix avulso         └──(quitado com Pix avulso      ├──(serviço extra)──► partially_paid
      sem conferência do dono)           sem conferência do dono)    └──(estorno)──► partially_refunded / refunded
                 │                                 │
                 ▼                                 ▼
           pending_review ──(dono aprova)──► paid
                 │
                 └──(dono marca divergente)──► unpaid / partially_paid
```
