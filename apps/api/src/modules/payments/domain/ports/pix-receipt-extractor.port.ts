export const PIX_RECEIPT_EXTRACTOR = Symbol('PIX_RECEIPT_EXTRACTOR');

export interface ExtractPixReceiptInput {
  imageBase64: string;
  mimeType: string;
  caption?: string | null;
}

export interface ExtractedPixReceipt {
  amountCents: number | null;
  paidAtIso: string | null;
  payerName: string | null;
  receiverName: string | null;
  bankName: string | null;
  endToEndId: string | null;
  confidence: 'high' | 'medium' | 'low';
  rawText: string | null;
  provider: 'gemini_vision' | 'sandbox';
}

export interface PixReceiptExtractor {
  extract(input: ExtractPixReceiptInput): Promise<ExtractedPixReceipt>;
}
