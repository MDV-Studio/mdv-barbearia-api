import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeCouponStatus,
  generateCouponCode,
} from '../../src/modules/coupons/domain/coupon-helpers';

describe('Coupons helpers', () => {
  it('generates clean uppercase alphanumeric coupon codes automatically', () => {
    const c1 = generateCouponCode('Campanha de Natal', 'percent', 15);
    const c2 = generateCouponCode(null, 'fixed', 1000);
    assert.match(c1, /^[A-Z0-9]{3,20}$/);
    assert.match(c2, /^[A-Z0-9]{3,20}$/);
    assert.ok(c1.includes('15'));
    assert.ok(c2.includes('R10'));
  });

  it('computes coupon status using exact start and expiration timestamps', () => {
    const now = new Date('2026-12-25T15:00:00Z');
    assert.equal(
      computeCouponStatus(
        {
          paused: false,
          maxUses: 10,
          uses: 2,
          startsAt: new Date('2026-12-25T14:00:00Z'),
          endsAt: new Date('2026-12-25T16:00:00Z'),
        },
        now,
      ),
      'active',
    );
    assert.equal(
      computeCouponStatus(
        {
          paused: false,
          maxUses: 10,
          uses: 2,
          startsAt: new Date('2026-12-25T10:00:00Z'),
          endsAt: new Date('2026-12-25T14:59:00Z'),
        },
        now,
      ),
      'ended',
    );
    assert.equal(
      computeCouponStatus(
        {
          paused: false,
          maxUses: 10,
          uses: 2,
          startsAt: new Date('2026-12-25T15:30:00Z'),
          endsAt: new Date('2026-12-26T18:00:00Z'),
        },
        now,
      ),
      'scheduled',
    );
  });
});
