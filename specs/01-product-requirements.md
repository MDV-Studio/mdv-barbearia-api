# 01 — Requisitos de Produto (Funcionais, Não Funcionais e Histórias de Usuário)

## 1. Visão Geral e Objetivos de Negócio

Plataforma web unificada que atua como:
1. **Vitrine pública** da barbearia (`/{slug}`) com SEO local e agendamento sem login.
2. **Canal de reserva com pagamento antecipado online** (Pix/cartão com incentivo de desconto configurável) e opção de pagar no local.
3. **Painel administrativo + PDV/Caixa (PWA mobile-first)** que une a **visão de agenda/reservas** com o **gerenciamento completo de pagamentos** — cobrindo pagamentos online, maquinetas (cartão e Pix na máquina), QR Pix de balcão, Pix avulso (ex.: Nubank) e dinheiro.
4. **Canal WhatsApp oficial (Cloud API)** para confirmações, lembretes, links de pagamento, OTP e, na Fase 2, chatbot de reserva.

### Objetivos de negócio
- Reduzir faltas (*no-show*) com pagamento antecipado e lembretes automáticos.
- Eliminar "furos" no controle financeiro dando visão unificada do dinheiro real que entrou (online, maquinetas com taxas, Pix avulso conferido e dinheiro no caixa).
- Dar presença digital profissional e rápida sem custo de site próprio.
- Gerar receita recorrente via mensalidade SaaS e, opcionalmente, taxa via split.

---

## 2. Atores

| Ator | Descrição |
| --- | --- |
| **Dono (Admin da barbearia)** | Acesso total ao tenant: catálogo, equipe, descontos, maquinetas/contas, conciliação financeira, fechamento de caixa, vitrine e configurações. |
| **Profissional (Barbeiro)** | Visualiza a própria agenda, cria/bloqueia horários, adiciona serviços extras no atendimento, registra pagamentos presenciais (quando habilitado) e vê suas comissões. |
| **Recepção (Opcional)** | Opera a agenda de todos os profissionais, realiza check-in/checkout no balcão, gera QR Pix / links e abre/opera o caixa do dia, sem acesso aos relatórios gerenciais globais ou alteração de taxas. |
| **Cliente final** | Reserva sem criar conta (nome + WhatsApp). Consulta, remarca e cancela via OTP. |
| **Admin da plataforma** | Gerencia tenants, planos, assinaturas e suporte. |
| **Sistemas externos** | PSP (pagamentos online + QR balcão), WhatsApp Cloud API, Provedores Smart POS (Fase 2), Google Calendar (Fase 2). |

---

## 3. Escopo por Fase

- **MVP (Fase 1):** Vitrine pública, painel PWA, serviços/equipe, agenda e disponibilidade anti-overbooking, reserva pública com desconto antecipado, checkout online (Pix/cartão via PSP), webhooks idempotentes, **PDV/Caixa completo no balcão** (maquineta manual com taxas estimadas, QR Pix dinâmico via PSP, Pix avulso ex. Nubank com fila de conferência, dinheiro com troco, pagamento misto/dividido, walk-in e acréscimo de serviço na cadeira, abertura/fechamento de caixa), lembretes via WhatsApp, financeiro completo (bruto, desconto, taxa real/estimada, líquido) e cadastro de clientes.
- **Fase 2:** **Integração Smart POS Cloud-to-Terminal (`PosProvider`: Mercado Pago Point / Stone Connect / PagBank)**, promoções e combos com validade, política avançada de cancelamento/no-show, sinal (`deposit`), chatbot determinístico no WhatsApp, campanhas, Google Calendar, comissões, relatório antecipado x no local e conciliação por extrato OFX/CSV.
- **Fase 3:** IA no chatbot (tool calling estrito), programa de fidelidade, lista de espera, avaliações públicas, domínio próprio, Open Finance (conciliação bancária automática de Pix avulso) e app nativo se houver demanda.
- **Fora de escopo inicial:** Estoque complexo de varejo, emissão fiscal (NFS-e/NFC-e), TEF tradicional via pinpad/cabo (SiTef/PayGo), marketplace de descoberta.

---

## 4. Requisitos Funcionais

Prioridade: **M** = Must (MVP) · **S** = Should (Fase 2) · **C** = Could (Fase 3)

### 4.1 Autenticação, Tenants e Permissões
| ID | Requisito | Prior. |
| --- | --- | --- |
| RF01 | Cadastro de barbearia (tenant) com criação do usuário dono e slug único para URL. | M |
| RF02 | Login por e-mail e senha, recuperação de senha, sessão com JWT curto e refresh token com rotação. | M |
| RF03 | Perfis de acesso (`owner`, `professional`, `reception`) com RBAC granular por módulo e permissão configurável para barbeiro registrar pagamento presencial. | M |
| RF04 | Convite de profissionais e recepção por e-mail ou link com expiração. | M |
| RF05 | Isolamento total de dados entre tenants via PostgreSQL Row Level Security (RLS). | M |

### 4.2 Catálogo: Serviços, Preços e Descontos
| ID | Requisito | Prior. |
| --- | --- | --- |
| RF06 | CRUD de serviços: nome, descrição, duração, preço em centavos, ativo/inativo, categoria e ordem. | M |
| RF07 | Associação serviço x profissional com override opcional de duração e preço por profissional. | M |
| RF08 | Desconto de antecipação por serviço (`inherit`, `custom`, `none`) com percentual padrão da barbearia. | M |
| RF09 | Configuração das formas de pagamento online elegíveis ao desconto (`pix`, `credit_card` ou ambos) e percentual específico para Pix se desejado. | M |
| RF10 | Alerta no painel quando o desconto somado às taxas do PSP reduz a margem abaixo do limite definido pelo dono. | S |
| RF11 | Promoção de serviço com preço promocional e período de validade. | S |
| RF12 | Combo promocional (conjunto de serviços com preço fechado e validade). | S |
| RF13 | Regra de exclusividade (D4): item em promoção/combo não acumula desconto de antecipação; a tela explica o motivo. | M |

### 4.3 Equipe e Agenda
| ID | Requisito | Prior. |
| --- | --- | --- |
| RF14 | CRUD de profissionais com foto, bio, serviços habilitados e ordem de exibição. | M |
| RF15 | Expediente semanal por profissional com intervalos (almoço) e folgas/bloqueios pontuais. | M |
| RF16 | Visão de agenda por dia e semana, filtrada por profissional, exibindo **status da reserva** e **badge financeiro** (Pago online, Pago local, Parcial, Pendente, Conferir Pix). | M |
| RF17 | Criação manual de agendamento (telefone/WhatsApp/balcão), remarcação e cancelamento. | M |
| RF18 | Cálculo de disponibilidade considerando duração, intervalos, bloqueios, antecedência mínima e máxima. | M |
| RF19 | Prevenção de overbooking garantida por constraint `EXCLUDE USING gist` no banco. | M |
| RF20 | Marcação de atendimento como em andamento (`in_progress`), concluído (`completed`), falta (`no_show`) ou cancelado (`cancelled`). | M |

### 4.4 Vitrine Pública e Reserva
| ID | Requisito | Prior. |
| --- | --- | --- |
| RF21 | Vitrine em `/{slug}` com nome, fotos, endereço, mapa, horários, botão WhatsApp, serviços, preços e equipe. | M |
| RF22 | Edição da vitrine pelo dono com upload/redimensionamento de imagens e pré-visualização. | M |
| RF23 | Selo de destaque quando houver desconto de antecipação (ex.: "Pague online e ganhe até 10% OFF"). | M |
| RF24 | Fluxo de reserva sem login: serviço(s), profissional (ou "qualquer"), data, horário, nome e WhatsApp. | M |
| RF25 | Tela de checkout exibindo preço normal, desconto aplicado (se elegível) e opções: **pagar agora com desconto** ou **pagar no local**. | M |
| RF26 | Hold do horário durante o checkout online (padrão 10 min), liberado automaticamente ao expirar. | M |
| RF27 | Registro explícito de consentimento (opt-in desmarcado por padrão) para mensagens de WhatsApp. | M |
| RF28 | Área do cliente `/{slug}/meus-agendamentos` com acesso via OTP no WhatsApp para ver, remarcar e cancelar. | M |
| RF29 | SEO técnico: metadados, JSON-LD `LocalBusiness` e SSR/ISR nas vitrines. | M |

### 4.5 Pagamentos Online (PSP)
| ID | Requisito | Prior. |
| --- | --- | --- |
| RF30 | Onboarding da barbearia no PSP (conta/subconta) com status de KYC visível no painel. | M |
| RF31 | Checkout online com Pix (QR Code + copia-e-cola) e cartão de crédito. | M |
| RF32 | Geração de link de pagamento reenviável (WhatsApp/cópia) com validade configurável. | M |
| RF33 | Webhooks do PSP idempotentes que atualizam pagamento e confirmam a reserva automaticamente. | M |
| RF34 | Registro de pagamentos presenciais no local (detalhado em 4.11). | M |
| RF35 | Cancelamento com estorno automático (via PSP) ou registro de devolução presencial conforme política da barbearia. | S |
| RF36 | Opção de sinal (`deposit`: valor fixo ou %) sem desconto de antecipação (D2). | S |
| RF37 | Taxa de plataforma opcional via split, incidindo apenas sobre o valor efetivamente pago online. | S |

### 4.6 Financeiro e Relatórios
| ID | Requisito | Prior. |
| --- | --- | --- |
| RF38 | Painel financeiro: receita por período, serviço, profissional, **forma de pagamento** (Pix, crédito, débito, dinheiro) e **canal** (online PSP, QR balcão PSP, maquineta, Pix avulso, caixa). | M |
| RF39 | Separação clara entre valores **recebidos confirmados**, **aguardando conferência** (ex.: Pix avulso), **pendentes** e **estornados**. | M |
| RF40 | Exibição de bruto, desconto concedido, taxas do PSP/maquineta (reais ou estimadas) e líquido por pagamento e consolidado. | M |
| RF41 | Resumo diário e mensal exportável em CSV. | S |
| RF42 | Comissão por profissional (% por serviço, configurável sobre bruto ou líquido após taxa) e relatório de comissões. | S |
| RF43 | Relatório comparativo "antecipado online x pagar no local": taxa de conversão e taxa de no-show. | S |
| RF44 | Indicadores de ocupação da agenda e ticket médio. | S |

### 4.7 Clientes
| ID | Requisito | Prior. |
| --- | --- | --- |
| RF45 | Cadastro automático de cliente a partir da reserva ou atendimento walk-in, deduplicado por telefone E.164 por tenant. | M |
| RF46 | Histórico de atendimentos, gastos, faltas, formas preferidas de pagamento e observações do barbeiro. | M |
| RF47 | Segmentação (inativos há N dias, aniversariantes, clientes frequentes). | S |

### 4.8 WhatsApp e Chatbot
| ID | Requisito | Prior. |
| --- | --- | --- |
| RF48 | Conexão do número de WhatsApp da barbearia (Cloud API) com status de saúde no painel. | M |
| RF49 | Mensagens transacionais por template aprovado: confirmação, lembretes (24h e 2h), cancelamento e link de pagamento. | M |
| RF50 | Envio de OTP para área do cliente. | M |
| RF51 | Chatbot determinístico de reserva (botões/listas). | S |
| RF52 | Transferência do chatbot para atendimento humano. | S |
| RF53 | Campanhas segmentadas apenas para clientes com opt-in, respeitando opt-out ("SAIR"). | S |
| RF54 | IA para interpretar texto livre chamando exclusivamente funções seguras do backend. | C |

### 4.9 Integrações e Extras
| ID | Requisito | Prior. |
| --- | --- | --- |
| RF55 | Espelhamento de agendamentos com Google Calendar por profissional (OAuth2); banco continua fonte de verdade. | S |
| RF56 | Programa de fidelidade. | C |
| RF57 | Lista de espera para horários lotados. | C |
| RF58 | Avaliação pós-atendimento exibida na vitrine. | C |
| RF59 | Domínio próprio e personalização visual da vitrine. | C |

### 4.10 Plataforma (Admin SaaS)
| ID | Requisito | Prior. |
| --- | --- | --- |
| RF60 | Planos, período de teste (trial) e cobrança de mensalidade das barbearias. | M |
| RF61 | Painel interno de gestão de tenants, status, métricas de uso e suporte. | S |

### 4.11 PDV, Maquinetas (POS), Pix Avulso, Comanda e Caixa *(Expansão Essencial)*
| ID | Requisito | Prior. |
| --- | --- | --- |
| RF62 | **Cadastro de Maquinetas (POS) e Perfis de Taxa:** o dono cadastra suas maquinetas (ex.: "Stone Balcão", "Ton Azul", "Point Smart") informando adquirente, tipo (`manual` ou `cloud_integrated` na Fase 2), apelido e taxas percentuais por modalidade (Débito, Crédito à vista, Crédito parcelado 2x–12x, Pix na máquina) + prazo de repasse (D+0/D+1/D+30). | M |
| RF63 | **Cadastro de Contas Externas para Pix Avulso:** o dono cadastra contas que recebem Pix fora do PSP (ex.: "Nubank PJ", "Inter do Dono") com descrição/chave mascarada para rastrear exatamente para onde foi cada Pix avulso. | M |
| RF64 | **QR Code Pix Dinâmico no Balcão (via PSP):** na tela de fechamento do atendimento, botão de 1 toque para gerar QR Code Pix do valor exato restante (via PSP da barbearia) com confirmação automática por webhook e sem desconto de antecipação. | M |
| RF65 | **Registro de Pagamento Presencial Completo (Comanda/PDV):** dar baixa em um atendimento escolhendo: Maquineta (Débito / Crédito / Pix na máquina + seleção da maquineta + parcelas + NSU/comprovante opcional), Pix Avulso (seleção da conta externa + foto/comprovante opcional), Dinheiro (valor recebido + cálculo de troco) ou QR Pix de Balcão. | M |
| RF66 | **Pagamento Misto / Dividido (Multi-payment):** permitir quitar um único atendimento/comanda com 2 ou mais pagamentos de métodos diferentes (ex.: R\$ 30 em dinheiro + R\$ 20 no Pix avulso, ou sinal/antecipado + saldo na maquineta). | M |
| RF67 | **Acréscimo de Serviços na Cadeira e Desconto Manual/Cortesia:** permitir adicionar serviços extras ao atendimento já agendado (preservando o snapshot original e cobrando apenas a diferença no local) e permitir desconto manual/cortesia com motivo obrigatório e trilha de auditoria. | M |
| RF68 | **Atendimento Avulso (Walk-in):** criar e fechar rapidamente um atendimento de cliente que chegou sem horário marcado, vinculando profissional, serviço(s) e pagamento(s) no caixa. | M |
| RF69 | **Fila de Conferência de Pix Avulso e Maquinetas:** pagamentos registrados em `manual_direct_pix` (ex.: Nubank) por barbeiro/recepção entram com `reconciliation_status = pending_review` até o dono conferir no extrato e marcar como `reconciled` ou `divergent`. | M |
| RF70 | **Sessão de Caixa Diária (Abertura, Movimentações e Fechamento):** abrir o caixa com fundo de troco inicial, registrar sangrias/suprimentos, e fechar o expediente conferindo: saldo físico em dinheiro (esperado x contado com diferença), total por maquineta (para bater com o resumo da máquina) e total de Pix avulso por conta bancária. | M |
| RF71 | **Integração Smart POS Cloud-to-Terminal (`PosProvider`):** parear terminais compatíveis (ex.: Mercado Pago Point API, Stone Connect / Pagar.me) via OAuth + `external_terminal_id`, enviar cobrança do valor exato direto para a tela da maquineta e receber confirmação/taxa real por webhook. | S |
| RF72 | **Conciliação de Extrato Bancário / Maquineta (OFX/CSV):** importar arquivo OFX/CSV (Nubank/adquirente) para sugerir conciliação automática de lançamentos `pending_review`. | S |
| RF73 | **Visão Unificada Agenda + Pagamento:** na agenda e no detalhe da reserva, exibir linha do tempo combinada (status do horário + itens da comanda + histórico de pagamentos + saldo restante a cobrar). | M |

---

## 5. Requisitos Não Funcionais

| Categoria | Requisito |
| --- | --- |
| **Segurança** | HTTPS obrigatório, Argon2id/bcrypt em senhas, rate limit em login/OTP/webhooks, RLS no PostgreSQL, tokens de PSP/WhatsApp/POS criptografados em repouso (AES-256-GCM), auditoria imutável (`audit_logs`) de preços, descontos manuais, estornos, conciliações e fechamento de caixa. |
| **LGPD** | Política de privacidade, opt-in explícito, exportação e exclusão/anonimização de dados do cliente, minimização de dados (nunca armazenar dados sensíveis de cartão; comprovantes com URL assinada de curta duração). |
| **Desempenho** | Disponibilidade em <= 500 ms (p95); vitrine com LCP < 2,5 s em 4G; registro de recebimento no PDV em <= 300 ms (p95). |
| **Disponibilidade** | Meta inicial de 99,5%, backups diários do PostgreSQL com teste mensal de restauração. |
| **Escalabilidade** | API stateless horizontalmente escalável, filas assíncronas (BullMQ), cache em Redis para vitrine e disponibilidade. |
| **Confiabilidade** | Retentativas com backoff exponencial, dead-letter queue (DLQ), idempotência estrita em webhooks e criação de cobranças/pagamentos. |
| **Usabilidade** | Painel PWA mobile-first utilizável com uma mão entre atendimentos; reserva em no máximo 5 telas; fechamento de pagamento no balcão em no máximo 3 toques; português do Brasil claro e direto. |
| **Observabilidade** | Logs JSON estruturados com `correlationId` e `tenantId`, Sentry, métricas de filas (Bull Board) e alertas de falha em webhooks. |
| **Manutenibilidade** | Monorepo Turborepo com tipos compartilhados (`packages/shared`), cobertura de testes unitários obrigatória no motor de preços, disponibilidade, conciliação e caixa, CI com lint/typecheck/tests. |
| **Acessibilidade** | Contraste WCAG AA, navegação por teclado e rótulos acessíveis em formulários. |

---

## 6. Histórias de Usuário do MVP

### Épicos A–H (Core do Documento Base)
- **US01–US03 (Conta e Vitrine):** Cadastro da barbearia com slug, convite de barbeiros e edição da vitrine.
- **US04–US06 (Catálogo e Descontos):** Cadastro de serviços, desconto de antecipação por serviço/padrão e alerta de margem.
- **US07–US10 (Equipe e Agenda):** Expediente/folgas, agenda mobile por barbeiro com status + badge financeiro, agendamento manual e marcação de concluído/falta.
- **US11–US16 (Reserva Pública):** Vitrine rápida, escolha sem login, comparação "pagar agora x no local", checkout Pix/cartão com hold de 10 min, opt-in LGPD e área do cliente via OTP.
- **US17–US21 (Pagamentos Online e Financeiro):** Onboarding PSP, link de pagamento no WhatsApp, relatórios por período/serviço/barbeiro/método/canal exibindo bruto, descontos, taxas e líquido.
- **US22–US24 (WhatsApp e Clientes):** Conexão Cloud API, confirmação/lembretes 24h e 2h, histórico do cliente.
- **US25–US26 (Plataforma):** Trial + assinatura da barbearia e painel do admin SaaS.

### Épico I: PDV, Maquinetas, Pix Avulso e Fechamento de Caixa *(Novo)*
- **US27.** Como **dono**, quero cadastrar minhas maquinetas com as taxas de débito, crédito e Pix na máquina, além das contas que recebem Pix avulso (ex.: Nubank), para o financeiro mostrar o valor líquido real e onde cada dinheiro caiu.
- **US28.** Como **barbeiro ou recepção**, quero fechar o atendimento do cliente recebendo via **QR Pix de balcão** (com baixa automática), **maquineta** (escolhendo a máquina e modalidade), **Pix avulso** (escolhendo a conta destino) ou **dinheiro** (com cálculo de troco).
- **US29.** Como **barbeiro ou recepção**, quero dividir o pagamento de um mesmo atendimento em mais de uma forma (ex.: R\$ 30 no Pix + R\$ 20 em dinheiro) e poder adicionar um serviço extra feito na hora sem perder o registro original da reserva.
- **US30.** Como **barbeiro ou recepção**, quero registrar rapidamente um cliente avulso (*walk-in*) que chegou sem agendar, já lançando o serviço e o pagamento no caixa do dia.
- **US31.** Como **dono**, quero ver uma fila rápida de **"Pix avulsos pendentes de conferência"** para bater com meu aplicativo do Nubank e aprovar ou sinalizar divergência em segundos.
- **US32.** Como **dono ou recepção**, quero abrir e fechar o caixa do dia vendo separadamente o esperado em dinheiro (com sangrias/troco), o total por maquineta (para bater com a filipeta/app da máquina), o total de Pix avulso por conta e o que já entrou online via PSP.
