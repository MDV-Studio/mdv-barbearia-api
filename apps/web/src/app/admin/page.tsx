export default function AdminDashboardPage() {
  const sections = [
    {
      title: 'Agenda + Status Financeiro',
      description: 'Horários por barbeiro com badge de pagamento (Online, Local, Parcial, Conferir Pix).',
    },
    {
      title: 'PDV / Receber no Balcão',
      description: 'QR Pix automático (PSP), Maquineta com taxa estimada, Pix avulso (Nubank) e Dinheiro com troco.',
    },
    {
      title: 'Conferir Pix Avulso',
      description: 'Fila rápida para o dono validar Pix enviados à chave externa no extrato.',
    },
    {
      title: 'Caixa Diário & Maquinetas',
      description: 'Abertura/fechamento de caixa, sangrias, lotes por maquineta e faturamento líquido.',
    },
  ];

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">Painel da Barbearia (PWA)</h1>
        <p className="text-sm text-zinc-400">
          Visão unificada de reservas, recebimentos presenciais/online e fechamento de caixa.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        {sections.map((section) => (
          <div
            key={section.title}
            className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-1.5"
          >
            <h2 className="font-semibold text-zinc-100">{section.title}</h2>
            <p className="text-sm text-zinc-400">{section.description}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
