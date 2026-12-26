import type { PendingReconciliationItem } from '../entities';

export interface ParsedBankTransaction {
  readonly transactionId: string;
  readonly dateIso: string;
  readonly amountCents: number;
  readonly memo: string;
}

export interface StatementMatchCandidate {
  readonly paymentId: string;
  readonly appointmentId: string;
  readonly customerName: string | null;
  readonly amountCents: number;
  readonly confidence: 'high' | 'medium';
  readonly transaction: ParsedBankTransaction;
}

function normalizeToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function parseAmountToCents(raw: string): number | null {
  let cleaned = raw.trim().replace(/[R$\s]/g, '');
  if (!cleaned) return null;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (cleaned.includes(',')) {
    cleaned = cleaned.replace(',', '.');
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}

function parseDateToIso(raw: string): string | null {
  const trimmed = raw.trim();
  const br = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(trimmed);
  if (br) {
    return `${br[3]}-${br[2]}-${br[1]}T12:00:00.000Z`;
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (iso) {
    return `${iso[1]}-${iso[2]}-${iso[3]}T12:00:00.000Z`;
  }
  const ofx = /^(\d{4})(\d{2})(\d{2})/.exec(trimmed);
  if (ofx) {
    return `${ofx[1]}-${ofx[2]}-${ofx[3]}T12:00:00.000Z`;
  }
  return null;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cols: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cols.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cols.push(current.trim());
  return cols;
}

export function parseOfxStatement(content: string): ParsedBankTransaction[] {
  const blocks = content.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/gi) ?? [];
  const results: ParsedBankTransaction[] = [];

  blocks.forEach((block, index) => {
    const readTag = (tag: string) => {
      const m = new RegExp(`<${tag}>([^<\\r\\n]+)`, 'i').exec(block);
      return m ? m[1].trim() : '';
    };
    const amountCents = parseAmountToCents(readTag('TRNAMT'));
    const dateIso = parseDateToIso(readTag('DTPOSTED'));
    if (!amountCents || !dateIso) return;
    const memo = readTag('MEMO') || readTag('NAME') || 'Pix recebido';
    const transactionId = readTag('FITID') || `ofx_${index + 1}`;
    results.push({ transactionId, dateIso, amountCents, memo });
  });

  return results;
}

export function parseCsvStatement(content: string): ParsedBankTransaction[] {
  const lines = content
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return [];

  const headerLine = lines[0];
  const delimiter =
    (headerLine.match(/;/g)?.length ?? 0) > (headerLine.match(/,/g)?.length ?? 0)
      ? ';'
      : ',';
  const headers = splitCsvLine(headerLine, delimiter).map(normalizeToken);

  const dateIdx = headers.findIndex((h) => h.includes('data') || h.includes('date'));
  const valueIdx = headers.findIndex((h) => h.includes('valor') || h.includes('amount'));
  const idIdx = headers.findIndex((h) => h.includes('identificador') || h === 'id');
  const descIdx = headers.findIndex((h) => h.includes('descri') || h.includes('memo') || h.includes('hist'));

  if (dateIdx < 0 || valueIdx < 0) return [];

  const results: ParsedBankTransaction[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i], delimiter);
    const amountCents = parseAmountToCents(cols[valueIdx] ?? '');
    const dateIso = parseDateToIso(cols[dateIdx] ?? '');
    if (!amountCents || !dateIso) continue;
    const memo = (descIdx >= 0 ? cols[descIdx] : '') || 'Transferência recebida';
    const transactionId = (idIdx >= 0 ? cols[idIdx] : '') || `csv_${i}`;
    results.push({ transactionId, dateIso, amountCents, memo });
  }

  return results;
}

export function parseBankStatement(
  content: string,
  format: 'auto' | 'csv' | 'ofx' = 'auto',
): ParsedBankTransaction[] {
  if (format === 'ofx' || (format === 'auto' && /<STMTTRN>/i.test(content))) {
    return parseOfxStatement(content);
  }
  return parseCsvStatement(content);
}

export function matchBankStatementToPending(
  transactions: readonly ParsedBankTransaction[],
  pendingItems: readonly PendingReconciliationItem[],
): StatementMatchCandidate[] {
  const usedTxIndexes = new Set<number>();
  const matches: StatementMatchCandidate[] = [];
  const ONE_DAY_MS = 86_400_000;

  for (const item of pendingItems) {
    const paymentDateMs = (
      item.payment.paidAt ?? item.payment.createdAt
    ).getTime();
    const customerTokens = (item.customerName ?? '')
      .split(/\s+/)
      .map(normalizeToken)
      .filter((t) => t.length >= 3);

    let bestIndex = -1;
    let bestConfidence: 'high' | 'medium' = 'medium';

    for (let i = 0; i < transactions.length; i += 1) {
      if (usedTxIndexes.has(i)) continue;
      const tx = transactions[i];
      if (tx.amountCents !== item.payment.grossCents) continue;

      const txDateMs = Date.parse(tx.dateIso);
      const diffMs = txDateMs - paymentDateMs;
      if (diffMs < -ONE_DAY_MS * 1.5 || diffMs > ONE_DAY_MS * 2.5) continue;

      const normalizedMemo = normalizeToken(tx.memo);
      const nameMatched =
        customerTokens.length > 0 &&
        customerTokens.some((token) => normalizedMemo.includes(token));

      if (nameMatched) {
        bestIndex = i;
        bestConfidence = 'high';
        break;
      }

      if (bestIndex === -1) {
        bestIndex = i;
        bestConfidence = 'medium';
      }
    }

    if (bestIndex >= 0) {
      usedTxIndexes.add(bestIndex);
      matches.push({
        paymentId: item.payment.id,
        appointmentId: item.payment.appointmentId,
        customerName: item.customerName,
        amountCents: item.payment.grossCents,
        confidence: bestConfidence,
        transaction: transactions[bestIndex],
      });
    }
  }

  return matches;
}
