import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DiscountSkippedReason,
  PaymentChannel,
  PaymentMethod,
  PaymentMode,
  PrepayDiscountMode,
} from '../enums/index.ts';
import { calculateEstimatedFeeCents } from '../money/index.ts';
import { calculateQuote } from './calculate-quote.ts';
import type { TenantPricingSettings } from './interfaces/index.ts';

const defaultSettings: TenantPricingSettings = {
  defaultPrepayDiscountPercent: 10,
  prepayDiscountMethods: [PaymentMethod.PIX, PaymentMethod.CREDIT_CARD],
  prepayDiscountPixPercent: 12,
};

describe('Pricing Engine (D2, D3, D4, RN05-RN11)', () => {
  it('applies Pix-specific inherited discount on full online prepayment', () => {
    const quote = calculateQuote({
      paymentMode: PaymentMode.PREPAID_FULL,
      paymentChannel: PaymentChannel.ONLINE_PSP,
      paymentMethod: PaymentMethod.PIX,
      settings: defaultSettings,
      items: [
        {
          serviceId: 'svc-corte',
          serviceName: 'Corte Degradê',
          durationMin: 45,
          priceGrossCents: 5000,
          prepayDiscountMode: PrepayDiscountMode.INHERIT,
          prepayDiscountPercent: null,
        },
      ],
    });

    assert.equal(quote.totalGrossCents, 5000);
    assert.equal(quote.totalDiscountCents, 600); // 12% de 5000
    assert.equal(quote.totalNetCents, 4400);
    assert.equal(quote.items[0]?.discountSkippedReason, null);
  });

  it('never stacks promotion with prepayment discount in mixed cart (D4 / RN08)', () => {
    const quote = calculateQuote({
      paymentMode: PaymentMode.PREPAID_FULL,
      paymentChannel: PaymentChannel.ONLINE_PSP,
      paymentMethod: PaymentMethod.CREDIT_CARD,
      settings: defaultSettings,
      items: [
        {
          serviceId: 'svc-promo',
          serviceName: 'Corte + Sobrancelha Promo',
          durationMin: 50,
          priceGrossCents: 6000,
          prepayDiscountMode: PrepayDiscountMode.INHERIT,
          prepayDiscountPercent: null,
          activePromotion: { promotionId: 'promo-1', promoPriceCents: 5000 },
        },
        {
          serviceId: 'svc-barba',
          serviceName: 'Barba',
          durationMin: 30,
          priceGrossCents: 3500,
          prepayDiscountMode: PrepayDiscountMode.CUSTOM,
          prepayDiscountPercent: 5,
        },
      ],
    });

    assert.equal(quote.items[0]?.priceNetCents, 5000);
    assert.equal(quote.items[0]?.discountCents, 0);
    assert.equal(quote.items[0]?.discountSkippedReason, DiscountSkippedReason.PROMO_ATIVA);

    assert.equal(quote.items[1]?.discountCents, 175); // 5% de 3500
    assert.equal(quote.items[1]?.priceNetCents, 3325);

    assert.equal(quote.totalPromoSavingsCents, 1000);
    assert.equal(quote.totalDiscountCents, 175);
    assert.equal(quote.totalNetCents, 8325);
  });

  it('never applies prepayment discount on counter Pix, manual POS, direct Pix or cash (RN05)', () => {
    for (const channel of [
      PaymentChannel.BALCAO_PSP_PIX,
      PaymentChannel.POS_MANUAL,
      PaymentChannel.MANUAL_DIRECT_PIX,
      PaymentChannel.CASH_REGISTER,
    ]) {
      const quote = calculateQuote({
        paymentMode: PaymentMode.PREPAID_FULL,
        paymentChannel: channel,
        paymentMethod: PaymentMethod.PIX,
        settings: defaultSettings,
        items: [
          {
            serviceId: 'svc-corte',
            serviceName: 'Corte',
            durationMin: 40,
            priceGrossCents: 4500,
            prepayDiscountMode: PrepayDiscountMode.INHERIT,
            prepayDiscountPercent: null,
          },
        ],
      });

      assert.equal(quote.totalDiscountCents, 0);
      assert.equal(quote.totalNetCents, 4500);
      assert.equal(quote.items[0]?.discountSkippedReason, DiscountSkippedReason.CANAL_NAO_ELEGIVEL);
    }
  });

  it('rounds discount down to cents (RN11) and skips discount on deposit (D2)', () => {
    const online = calculateQuote({
      paymentMode: PaymentMode.PREPAID_FULL,
      paymentChannel: PaymentChannel.ONLINE_PSP,
      paymentMethod: PaymentMethod.CREDIT_CARD,
      settings: defaultSettings,
      items: [
        {
          serviceId: 'svc-x',
          serviceName: 'Acabamento',
          durationMin: 15,
          priceGrossCents: 1999,
          prepayDiscountMode: PrepayDiscountMode.CUSTOM,
          prepayDiscountPercent: 7.5,
        },
      ],
    });
    // 1999 * 7.5 / 100 = 149.925 -> floor = 149
    assert.equal(online.totalDiscountCents, 149);
    assert.equal(online.totalNetCents, 1850);

    const deposit = calculateQuote({
      paymentMode: PaymentMode.DEPOSIT,
      paymentChannel: PaymentChannel.ONLINE_PSP,
      paymentMethod: PaymentMethod.PIX,
      settings: defaultSettings,
      items: [
        {
          serviceId: 'svc-x',
          serviceName: 'Acabamento',
          durationMin: 15,
          priceGrossCents: 1999,
          prepayDiscountMode: PrepayDiscountMode.INHERIT,
          prepayDiscountPercent: null,
        },
      ],
    });
    assert.equal(deposit.totalDiscountCents, 0);
    assert.equal(deposit.items[0]?.discountSkippedReason, DiscountSkippedReason.MODO_NAO_ELEGIVEL);
  });

  it('calculates estimated manual POS fees in cents accurately (RN25)', () => {
    // R$ 50,00 no crédito à vista com taxa de 3.49% -> 174.5 -> 175 centavos
    assert.equal(calculateEstimatedFeeCents(5000, 3.49), 175);
    // R$ 40,00 no débito com taxa de 1.99% -> 79.6 -> 80 centavos
    assert.equal(calculateEstimatedFeeCents(4000, 1.99), 80);
  });
});
