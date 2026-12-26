import type { PixKeyType } from '../entities';

function normalizeAscii(value: string, maxLength: number): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, maxLength);
}

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

export function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function maskPixKey(rawKey: string, keyType: PixKeyType): string {
  const trimmed = rawKey.trim();
  if (keyType === 'email') {
    const [user, domain] = trimmed.split('@');
    if (user && domain) {
      return `${user.slice(0, 2)}***@${domain}`;
    }
  }
  if (trimmed.length <= 6) {
    return `${trimmed.slice(0, 2)}***`;
  }
  return `${trimmed.slice(0, 4)}***${trimmed.slice(-4)}`;
}

export function generateStaticPixBrCode(input: {
  pixKey: string;
  beneficiaryName: string;
  beneficiaryCity: string;
  amountCents: number;
  txid?: string;
}): string {
  const merchantName = normalizeAscii(input.beneficiaryName, 25) || 'BARBEARIA';
  const merchantCity = normalizeAscii(input.beneficiaryCity, 15) || 'BRASIL';
  const cleanTxid =
    (input.txid ?? '***')
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 25) || '***';

  const merchantAccount = tlv(
    '26',
    `${tlv('00', 'br.gov.bcb.pix')}${tlv('01', input.pixKey.trim())}`,
  );
  const amountField =
    input.amountCents > 0
      ? tlv('54', (input.amountCents / 100).toFixed(2))
      : '';
  const additionalData = tlv('62', tlv('05', cleanTxid));

  const withoutCrc = [
    tlv('00', '01'),
    merchantAccount,
    tlv('52', '0000'),
    tlv('53', '986'),
    amountField,
    tlv('58', 'BR'),
    tlv('59', merchantName),
    tlv('60', merchantCity),
    additionalData,
    '6304',
  ].join('');

  return `${withoutCrc}${crc16Ccitt(withoutCrc)}`;
}
