import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-6 py-16">
      <div className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-wider text-amber-400">
          Barber SaaS · Monorepo MVP
        </p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Vitrine, Reserva Online e Gestão Financeira de Barbearias
        </h1>
        <p className="text-zinc-400">
          Ambiente inicial configurado com Next.js App Router (SSR/ISR + PWA), NestJS modular e
          motor de preços compartilhado.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/barbearia-exemplo"
          className="rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-zinc-950 hover:bg-amber-400"
        >
          Ver vitrine pública (demo)
        </Link>
        <Link
          href="/admin"
          className="rounded-lg border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-100 hover:bg-zinc-900"
        >
          Abrir painel administrativo (PWA)
        </Link>
      </div>
    </main>
  );
}
