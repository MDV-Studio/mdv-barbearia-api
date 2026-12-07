import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Barber SaaS — Painel da Barbearia',
    short_name: 'Barber SaaS',
    description: 'Agenda, reservas online, PDV, maquinetas e caixa da sua barbearia.',
    start_url: '/admin',
    display: 'standalone',
    background_color: '#09090b',
    theme_color: '#09090b',
    lang: 'pt-BR',
  };
}
