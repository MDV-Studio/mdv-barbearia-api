import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UserRole } from '@mdv-barbearia-api/shared';
import { Permission } from '../../src/shared/domain/enums';
import { resolveUserPermissions } from '../../src/shared/domain/security/resolve-user-permissions';

describe('RBAC resolveUserPermissions (RF03)', () => {
  it('grants all permissions to owner', () => {
    const permissions = resolveUserPermissions(UserRole.OWNER, false);
    assert.deepEqual(permissions, Object.values(Permission));
  });

  it('grants reception operational permissions without owner-only finance permissions', () => {
    const permissions = resolveUserPermissions(UserRole.RECEPTION, true);

    assert.equal(permissions.includes(Permission.APPOINTMENT_READ_ALL), true);
    assert.equal(permissions.includes(Permission.PAYMENT_REGISTER), true);
    assert.equal(permissions.includes(Permission.CASH_SESSION_OPERATE), true);
    assert.equal(permissions.includes(Permission.TENANT_MANAGE), false);
    assert.equal(permissions.includes(Permission.PAYMENT_RECONCILE), false);
    assert.equal(permissions.includes(Permission.PAYMENT_REFUND), false);
    assert.equal(permissions.includes(Permission.POS_MANAGE), false);
  });

  it('grants payment:register to professional only when canRegisterPayments is true', () => {
    const withPayment = resolveUserPermissions(UserRole.PROFESSIONAL, true);
    const withoutPayment = resolveUserPermissions(UserRole.PROFESSIONAL, false);

    assert.equal(withPayment.includes(Permission.PAYMENT_REGISTER), true);
    assert.equal(withPayment.includes(Permission.APPOINTMENT_READ_OWN), true);
    assert.equal(withPayment.includes(Permission.APPOINTMENT_READ_ALL), false);
    assert.equal(withPayment.includes(Permission.TENANT_MANAGE), false);

    assert.equal(withoutPayment.includes(Permission.PAYMENT_REGISTER), false);
    assert.equal(withoutPayment.includes(Permission.APPOINTMENT_READ_OWN), true);
  });
});
