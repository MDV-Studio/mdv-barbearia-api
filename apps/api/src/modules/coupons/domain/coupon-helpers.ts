import { randomBytes } from 'node:crypto';

export type CouponKind = 'percent' | 'fixed';
export type CouponColor = 'wine' | 'black' | 'blue' | 'green';
export type CouponStatus = 'active' | 'paused' | 'scheduled' | 'ended' | 'exhausted';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomSuffix(length = 4): string {
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

/**
 * Gera um código de cupom único e amigável (ex.: NATAL10K4P8, DESC15X9M2, R10F4Q7).
 * Remove acentos/símbolos e mantém o resultado em [A-Z0-9]{3,20}.
 */
export function generateCouponCode(
  title: string | null | undefined,
  kind: CouponKind,
  value: number,
): string {
  const baseTitle = (title ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);

  const amountPart =
    kind === 'percent'
      ? String(value)
      : `R${Math.max(1, Math.round(value / 100))}`;

  const prefix = (baseTitle || 'DESC').slice(0, Math.max(2, 12 - amountPart.length));
  const suffix = randomSuffix(4);
  return `${prefix}${amountPart}${suffix}`.slice(0, 20);
}

export function computeCouponStatus(
  coupon: {
    paused: boolean;
    maxUses: number | null;
    uses: number;
    startsAt: Date;
    endsAt: Date;
  },
  now: Date = new Date(),
): CouponStatus {
  if (coupon.paused) return 'paused';
  if (coupon.maxUses !== null && coupon.uses >= coupon.maxUses) return 'exhausted';
  if (now.getTime() < coupon.startsAt.getTime()) return 'scheduled';
  if (now.getTime() > coupon.endsAt.getTime()) return 'ended';
  return 'active';
}
