import {
  PaymentChannel,
  PaymentMethod,
  PaymentMode,
  PrepayDiscountMode,
} from '../enums.ts';

export type DiscountSkippedReason =
  | 'PROMO_ATIVA'
  | 'MODO_NAO_ELEGIVEL'
  | 'CANAL_NAO_ELEGIVEL'
  | 'METODO_NAO_ELEGIVEL'
  | 'SEM_DESCONTO_CONFIGURADO'
  | 'SERVICO_EXTRA_LOCAL';

export interface PricingServiceItemInput {
  serviceId: string;
  serviceName: string;
  durationMin: number;
  priceGrossCents: number;
  prepayDiscountMode: PrepayDiscountMode;
  prepayDiscountPercent: number | null;
  activePromotion?: {
    promotionId: string;
    promoPriceCents: number;
  } | null;
  isExtra?: boolean;
}

export interface TenantPricingSettings {
  defaultPrepayDiscountPercent: number;
  prepayDiscountMethods: readonly PaymentMethod[];
  prepayDiscountPixPercent?: number | null;
}

export interface QuoteInput {
  items: readonly PricingServiceItemInput[];
  paymentMode: PaymentMode;
  paymentChannel: PaymentChannel;
  paymentMethod: PaymentMethod;
  settings: TenantPricingSettings;
}

export interface QuotedItem {
  serviceId: string;
  serviceName: string;
  durationMin: number;
  isExtra: boolean;
  priceGrossCents: number;
  promotionId: string | null;
  priceAfterPromoCents: number;
  discountPercent: number;
  discountCents: number;
  priceNetCents: number;
  discountSkippedReason: DiscountSkippedReason | null;
}

export interface QuoteResult {
  items: QuotedItem[];
  totalGrossCents: number;
  totalPromoSavingsCents: number;
  totalDiscountCents: number;
  totalNetCents: number;
}

function resolveDiscountPercent(
  item: PricingServiceItemInput,
  method: PaymentMethod,
  settings: TenantPricingSettings,
): number {
  if (item.prepayDiscountMode === PrepayDiscountMode.NONE) {
    return 0;
  }
  if (item.prepayDiscountMode === PrepayDiscountMode.CUSTOM) {
    return Math.max(0, item.prepayDiscountPercent ?? 0);
  }
  if (
    method === PaymentMethod.PIX &&
    settings.prepayDiscountPixPercent !== undefined &&
    settings.prepayDiscountPixPercent !== null
  ) {
    return Math.max(0, settings.prepayDiscountPixPercent);
  }
  return Math.max(0, settings.defaultPrepayDiscountPercent);
}

/**
 * Motor de preços puro (D2, D3, D4, RN05-RN11, RN23).
 * Deve ser executado no backend como fonte de verdade para site, link, PDV e bot.
 */
export function calculateQuote(input: QuoteInput): QuoteResult {
  const { items, paymentMode, paymentChannel, paymentMethod, settings } = input;

  const quotedItems: QuotedItem[] = items.map((item) => {
    if (!Number.isInteger(item.priceGrossCents) || item.priceGrossCents < 0) {
      throw new RangeError(`Invalid priceGrossCents for ${item.serviceId}`);
    }

    const isExtra = Boolean(item.isExtra);

    // 1. Serviço extra adicionado na cadeira não recebe desconto de antecipação (RN23)
    if (isExtra) {
      return {
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        durationMin: item.durationMin,
        isExtra: true,
        priceGrossCents: item.priceGrossCents,
        promotionId: null,
        priceAfterPromoCents: item.priceGrossCents,
        discountPercent: 0,
        discountCents: 0,
        priceNetCents: item.priceGrossCents,
        discountSkippedReason: 'SERVICO_EXTRA_LOCAL',
      };
    }

    // 2. Promoção ou combo ativo tem prioridade exclusiva (D4 / RN07)
    if (item.activePromotion) {
      const promoPrice = item.activePromotion.promoPriceCents;
      return {
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        durationMin: item.durationMin,
        isExtra: false,
        priceGrossCents: item.priceGrossCents,
        promotionId: item.activePromotion.promotionId,
        priceAfterPromoCents: promoPrice,
        discountPercent: 0,
        discountCents: 0,
        priceNetCents: promoPrice,
        discountSkippedReason: 'PROMO_ATIVA',
      };
    }

    // 3. Elegibilidade de modo, canal e método (D2 / RN05)
    if (paymentMode !== PaymentMode.PREPAID_FULL) {
      return {
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        durationMin: item.durationMin,
        isExtra: false,
        priceGrossCents: item.priceGrossCents,
        promotionId: null,
        priceAfterPromoCents: item.priceGrossCents,
        discountPercent: 0,
        discountCents: 0,
        priceNetCents: item.priceGrossCents,
        discountSkippedReason: 'MODO_NAO_ELEGIVEL',
      };
    }

    if (paymentChannel !== PaymentChannel.ONLINE_PSP) {
      return {
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        durationMin: item.durationMin,
        isExtra: false,
        priceGrossCents: item.priceGrossCents,
        promotionId: null,
        priceAfterPromoCents: item.priceGrossCents,
        discountPercent: 0,
        discountCents: 0,
        priceNetCents: item.priceGrossCents,
        discountSkippedReason: 'CANAL_NAO_ELEGIVEL',
      };
    }

    if (!settings.prepayDiscountMethods.includes(paymentMethod)) {
      return {
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        durationMin: item.durationMin,
        isExtra: false,
        priceGrossCents: item.priceGrossCents,
        promotionId: null,
        priceAfterPromoCents: item.priceGrossCents,
        discountPercent: 0,
        discountCents: 0,
        priceNetCents: item.priceGrossCents,
        discountSkippedReason: 'METODO_NAO_ELEGIVEL',
      };
    }

    const percent = resolveDiscountPercent(item, paymentMethod, settings);
    if (percent <= 0) {
      return {
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        durationMin: item.durationMin,
        isExtra: false,
        priceGrossCents: item.priceGrossCents,
        promotionId: null,
        priceAfterPromoCents: item.priceGrossCents,
        discountPercent: 0,
        discountCents: 0,
        priceNetCents: item.priceGrossCents,
        discountSkippedReason: 'SEM_DESCONTO_CONFIGURADO',
      };
    }

    // Arredondamento sempre para baixo no desconto (RN11)
    const discountCents = Math.floor((item.priceGrossCents * percent) / 100);
    const priceNetCents = item.priceGrossCents - discountCents;

    return {
      serviceId: item.serviceId,
      serviceName: item.serviceName,
      durationMin: item.durationMin,
      isExtra: false,
      priceGrossCents: item.priceGrossCents,
      promotionId: null,
      priceAfterPromoCents: item.priceGrossCents,
      discountPercent: percent,
      discountCents,
      priceNetCents,
      discountSkippedReason: null,
    };
  });

  const totalGrossCents = quotedItems.reduce((sum, i) => sum + i.priceGrossCents, 0);
  const totalPromoSavingsCents = quotedItems.reduce(
    (sum, i) => sum + (i.priceGrossCents - i.priceAfterPromoCents),
    0,
  );
  const totalDiscountCents = quotedItems.reduce((sum, i) => sum + i.discountCents, 0);
  const totalNetCents = quotedItems.reduce((sum, i) => sum + i.priceNetCents, 0);

  return {
    items: quotedItems,
    totalGrossCents,
    totalPromoSavingsCents,
    totalDiscountCents,
    totalNetCents,
  };
}
