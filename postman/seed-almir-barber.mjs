const API = process.env.SEED_API_URL ?? 'http://localhost:3001/api/v1';
const SLUG = 'almir-barber';
const EMAIL = 'almir@almirbarber.com.br';
const PASSWORD = process.env.ALMIR_PASSWORD ?? 'SenhaForte@123';

async function api(method, path, { body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const json = res.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : null;
  return { ok: res.ok, status: res.status, json, text };
}

let token;
let isNew = false;

const reg = await api('POST', '/auth/register-tenant', {
  body: {
    tenantName: 'Barbearia Almir Barber',
    slug: SLUG,
    timezone: 'America/Maceio',
    ownerEmail: EMAIL,
    password: PASSWORD,
  },
});

if (reg.ok) {
  token = reg.json.data.accessToken;
  isNew = true;
  console.log('Tenant oficial almir-barber criado!');
} else if (reg.status === 409) {
  const login = await api('POST', '/auth/login', {
    body: { tenantSlug: SLUG, email: EMAIL, password: PASSWORD },
  });
  if (!login.ok) {
    throw new Error(`almir-barber já existe mas login falhou: ${login.text}`);
  }
  token = login.json.data.accessToken;
  console.log('Tenant oficial almir-barber já existe — atualizando perfil e endereço...');
} else {
  throw new Error(`Falha ao criar almir-barber: HTTP ${reg.status} ${reg.text}`);
}

const profileRes = await api('PUT', '/admin/profile', {
  token,
  body: {
    description: 'Barbearia clássica no Poço, Maceió. Corte, barba e cuidado sem pressa.',
    address: 'R. Cap. Marinho Falcão, 125 - Poço',
    city: 'Maceió',
    state: 'AL',
    postalCode: '57025-260',
    whatsappNumber: '+5582999990000',
    instagramUrl: 'https://instagram.com/almirbarber',
  },
});
if (!profileRes.ok) throw new Error(`PUT /admin/profile falhou: ${profileRes.text}`);

await api('PUT', '/admin/settings', {
  token,
  body: {
    defaultPrepayDiscountPercent: 10,
    prepayDiscountPixPercent: 10,
    holdMinutes: 10,
    minNoticeMinutes: 30,
    maxAdvanceDays: 30,
    cancelDeadlineHours: 4,
    lateCancelPolicy: 'retain_full',
    requirePaymentToComplete: false,
  },
});

if (isNew) {
  const servicesInput = [
    { name: 'Corte social', category: 'cabelo', durationMin: 40, priceCents: 5000, sortOrder: 1 },
    { name: 'Barba completa', category: 'barba', durationMin: 30, priceCents: 4000, sortOrder: 2 },
    { name: 'Corte + barba', category: 'cabelo', durationMin: 70, priceCents: 8000, sortOrder: 3 },
    { name: 'Pezinho e contorno', category: 'acabamento', durationMin: 15, priceCents: 2000, sortOrder: 4 },
    { name: 'Design de sobrancelha', category: 'sobrancelha', durationMin: 20, priceCents: 2500, sortOrder: 5 },
  ];
  const createdServices = [];
  for (const s of servicesInput) {
    const r = await api('POST', '/admin/services', { token, body: s });
    if (r.ok) createdServices.push(r.json.data);
  }

  const proRes = await api('POST', '/admin/professionals', {
    token,
    body: { name: 'Almir', bio: 'Degradê · Navalhado' },
  });
  const pro = proRes.json.data;

  await api('PUT', `/admin/professionals/${pro.id}/services`, {
    token,
    body: {
      services: createdServices.map((s) => ({
        serviceId: s.id,
        durationOverrideMin: null,
        priceOverrideCents: null,
      })),
    },
  });

  await api('PUT', `/admin/professionals/${pro.id}/working-hours`, {
    token,
    body: {
      days: [
        { weekday: 1, startTime: '09:00', endTime: '20:00', breakStart: '12:00', breakEnd: '13:00' },
        { weekday: 2, startTime: '09:00', endTime: '20:00', breakStart: '12:00', breakEnd: '13:00' },
        { weekday: 3, startTime: '09:00', endTime: '20:00', breakStart: '12:00', breakEnd: '13:00' },
        { weekday: 4, startTime: '09:00', endTime: '20:00', breakStart: '12:00', breakEnd: '13:00' },
        { weekday: 5, startTime: '09:00', endTime: '20:00', breakStart: '12:00', breakEnd: '13:00' },
        { weekday: 6, startTime: '08:00', endTime: '18:00', breakStart: '12:00', breakEnd: '13:00' },
      ],
    },
  });

  const posRes = await api('POST', '/admin/pos-terminals', {
    token,
    body: { name: 'Maquineta Balcão', acquirer: 'Stone' },
  });
  if (posRes.ok) {
    await api('PUT', `/admin/pos-terminals/${posRes.json.data.id}/fee-rules`, {
      token,
      body: {
        rules: [
          { method: 'debit_card', installments: 1, feePercent: 1.99, fixedFeeCents: 0, settlementDays: 1 },
          { method: 'credit_card', installments: 1, feePercent: 3.49, fixedFeeCents: 0, settlementDays: 30 },
        ],
      },
    });
  }

  await api('POST', '/admin/external-bank-accounts', {
    token,
    body: {
      label: 'Nubank do Almir',
      bankName: 'Nubank',
      pixKeyType: 'email',
      pixKey: 'almir@almirbarber.com.br',
      beneficiaryName: 'Barbearia Almir Barber',
      beneficiaryCity: 'Maceio',
    },
  });
}

const storefront = await api('GET', `/public/${SLUG}`);
console.log('Vitrine ao vivo verificada:', {
  name: storefront.json.data.tenant.name,
  slug: storefront.json.data.tenant.slug,
  address: storefront.json.data.profile.address,
  city: storefront.json.data.profile.city,
  state: storefront.json.data.profile.state,
  postalCode: storefront.json.data.profile.postalCode,
  servicesCount: storefront.json.data.services.length,
  professionalsCount: storefront.json.data.professionals.length,
});
