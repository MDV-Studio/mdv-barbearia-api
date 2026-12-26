import type {
  ExtractedPixReceipt,
  ExtractPixReceiptInput,
  PixReceiptExtractor,
} from '../../domain/ports/pix-receipt-extractor.port';

function parseBrazilianAmountToCents(raw: string): number | null {
  const match = raw.match(/R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{2})|\d+(?:[.,]\d{2})?)/i);
  const candidate = match ? match[1] : null;
  if (!candidate) return null;
  const normalized = candidate.includes(',')
    ? candidate.replace(/\./g, '').replace(',', '.')
    : candidate;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}

/**
 * Extrator Sandbox determinístico para testes locais sem necessidade de chave de API externa.
 * Analisa hints no texto da legenda (caption) ou no texto decodificado quando fornecido.
 */
export class SandboxPixReceiptExtractor implements PixReceiptExtractor {
  async extract(input: ExtractPixReceiptInput): Promise<ExtractedPixReceipt> {
    const caption = (input.caption ?? '').trim();
    const decodedSnippet = (() => {
      try {
        const text = Buffer.from(input.imageBase64, 'base64').toString('utf8');
        return /^[\x20-\x7E\u00C0-\u024F\s]+$/.test(text.slice(0, 200))
          ? text.slice(0, 500)
          : '';
      } catch {
        return '';
      }
    })();

    const combined = `${caption}\n${decodedSnippet}`.trim();
    const amountCents = parseBrazilianAmountToCents(combined);

    const bankMatch = combined.match(
      /\b(Nubank|Inter|Ita[uú]|Bradesco|Santander|Caixa|Banco do Brasil|C6|PicPay|Mercado Pago)\b/i,
    );
    const e2eMatch = combined.match(/\b(E\d{8}[A-Za-z0-9]{10,25})\b/);
    const payerMatch = combined.match(/(?:de|pagador|nome)\s*[:\-]\s*([^\n,|;\-]{3,60})/i);

    return {
      amountCents,
      paidAtIso: new Date().toISOString(),
      payerName: payerMatch ? payerMatch[1].trim() : null,
      receiverName: null,
      bankName: bankMatch ? bankMatch[1] : null,
      endToEndId: e2eMatch ? e2eMatch[1] : null,
      confidence: amountCents !== null ? 'medium' : 'low',
      rawText: combined || null,
      provider: 'sandbox',
    };
  }
}

/**
 * Extrator real via Google Gemini Vision API (HTTP REST sem dependências extras).
 * Suporta comprovantes Pix do Nubank, Inter, Itaú, Bradesco, BB, Caixa, C6, etc.
 */
export class GeminiVisionPixReceiptExtractor implements PixReceiptExtractor {
  constructor(
    private readonly apiKey: string,
    private readonly model = 'gemini-2.5-flash',
  ) {}

  async extract(input: ExtractPixReceiptInput): Promise<ExtractedPixReceipt> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const prompt = [
      'Analise esta imagem de comprovante Pix brasileiro (ex.: Nubank, Inter, Itaú, Bradesco, Caixa, BB).',
      'Retorne APENAS um JSON válido com as chaves exatas:',
      '{ "amountCents": number | null, "paidAtIso": string | null, "payerName": string | null, "receiverName": string | null, "bankName": string | null, "endToEndId": string | null, "confidence": "high" | "medium" | "low" }',
      'Regras:',
      '- amountCents deve ser inteiro em centavos (ex.: R$ 50,00 -> 5000).',
      '- paidAtIso em formato ISO 8601 UTC quando visível.',
      '- Se não conseguir ler um campo com certeza, retorne null.',
      input.caption ? `Legenda enviada junto pelo cliente: "${input.caption}"` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: input.mimeType || 'image/jpeg',
                  data: input.imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0,
        },
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`Gemini Vision HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const parsed = JSON.parse(rawText) as Partial<ExtractedPixReceipt>;

    return {
      amountCents:
        typeof parsed.amountCents === 'number' && Number.isFinite(parsed.amountCents)
          ? Math.round(parsed.amountCents)
          : null,
      paidAtIso: typeof parsed.paidAtIso === 'string' ? parsed.paidAtIso : null,
      payerName: typeof parsed.payerName === 'string' ? parsed.payerName : null,
      receiverName:
        typeof parsed.receiverName === 'string' ? parsed.receiverName : null,
      bankName: typeof parsed.bankName === 'string' ? parsed.bankName : null,
      endToEndId:
        typeof parsed.endToEndId === 'string' ? parsed.endToEndId : null,
      confidence:
        parsed.confidence === 'high' ||
        parsed.confidence === 'medium' ||
        parsed.confidence === 'low'
          ? parsed.confidence
          : 'low',
      rawText: rawText || null,
      provider: 'gemini_vision',
    };
  }
}

export class CompositePixReceiptExtractor implements PixReceiptExtractor {
  private readonly sandbox = new SandboxPixReceiptExtractor();
  private readonly gemini: GeminiVisionPixReceiptExtractor | null;

  constructor(apiKey?: string | null, model?: string) {
    const trimmed = apiKey?.trim();
    this.gemini = trimmed
      ? new GeminiVisionPixReceiptExtractor(trimmed, model || 'gemini-2.5-flash')
      : null;
  }

  async extract(input: ExtractPixReceiptInput): Promise<ExtractedPixReceipt> {
    if (!this.gemini) {
      return this.sandbox.extract(input);
    }
    return this.gemini.extract(input);
  }
}
