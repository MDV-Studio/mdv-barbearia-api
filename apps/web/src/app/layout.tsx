import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Barber SaaS — Vitrine, Agenda e Financeiro para Barbearias',
  description:
    'Agendamento online sem login com pagamento antecipado, PDV de balcão, maquinetas, Pix e fechamento de caixa.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">{children}</body>
    </html>
  );
}
