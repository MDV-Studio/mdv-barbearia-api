interface StorefrontPageProps {
  params: Promise<{ slug: string }>;
}

export default async function StorefrontPage({ params }: StorefrontPageProps) {
  const { slug } = await params;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-6 py-12">
      <header className="space-y-1">
        <span className="inline-block rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
          Pague online e ganhe desconto de antecipação
        </span>
        <h1 className="text-2xl font-bold">Vitrine pública: /{slug}</h1>
        <p className="text-sm text-zinc-400">
          Rota SSR/ISR preparada para SEO local (LocalBusiness), catálogo de serviços, equipe e
          reserva sem login (RF21–RF29).
        </p>
      </header>
    </main>
  );
}
