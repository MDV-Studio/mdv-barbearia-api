import { DiscountSkippedReason } from '../enums/discount-skipped-reason.enum.ts';
import { PaymentChannel } from '../enums/payment-channel.enum.ts';
import { PaymentMode } from '../enums/payment-mode.enum.ts';
import type { PricingServiceItemInput } from './interfaces/pricing-service-item-input.interface.ts';
import type { QuoteInput } from './interfaces/quote-input.interface.ts';
import type { QuoteResult } from './interfaces/quote-result.interface.ts';
import type { QuotedItem } from './interfaces/quoted-item.interface.ts';
import { resolveDiscountPercent } from './resolve-discount-percent.ts';

function buildQuotedItemWithoutDiscount(
  item: PricingServiceItemInput,
  discountSkippedReason: DiscountSkippedReason,
  options?: { isExtra?: boolean; promotionId?: string | null; priceAfterPromoCents?: number },
): QuotedItem {
  const priceAfterPromoCents = options?.priceAfterPromoCents ?? item.priceGrossCents;

  return {
    serviceId: item.serviceId,
    serviceName: item.serviceName,
    durationMin: item.durationMin,
    isExtra: options?.isExtra ?? false,
    priceGrossCents: item.priceGrossCents,
    promotionId: options?.promotionId ?? null,
    priceAfterPromoCents,
    discountPercent: 0,
    discountCents: 0,
    priceNetCents: priceAfterPromoCents,
    discountSkippedReason,
  };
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

    // 1. Serviço extra adicionado na cadeira não recebe desconto de antecipação (RN23)
    if (item.isExtra) {
      return buildQuotedItemWithoutDiscount(item, DiscountSkippedReason.SERVICO_EXTRA_LOCAL, {
        isExtra: true,
      });
    }

    // 2. Promoção ou combo ativo tem prioridade exclusiva (D4 / RN07)
    if (item.activePromotion) {
      return buildQuotedItemWithoutDiscount(item, DiscountSkippedReason.PROMO_ATIVA, {
        promotionId: item.activePromotion.promotionId,
        priceAfterPromoCents: item.activePromotion.promoPriceCents,
      });
    }

    // 3. Elegibilidade de modo, canal e método (D2 / RN05)
    if (paymentMode !== PaymentMode.PREPAID_FULL) {
      return buildQuotedItemWithoutDiscount(item, DiscountSkippedReason.MODO_NAO_ELEGIVEL);
    }

    if (paymentChannel !== PaymentChannel.ONLINE_PSP) {
      return buildQuotedItemWithoutDiscount(item, DiscountSkippedReason.CANAL_NAO_ELEGIVEL);
    }

    if (!settings.prepayDiscountMethods.includes(paymentMethod)) {
      return buildQuotedItemWithoutDiscount(item, DiscountSkippedReason.METODO_NAO_ELEGIVEL);
    }

    const percent = resolveDiscountPercent(item, paymentMethod, settings);
    if (percent <= 0) {
      return buildQuotedItemWithoutDiscount(item, DiscountSkippedReason.SEM_DESCONTO_CONFIGURADO);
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
