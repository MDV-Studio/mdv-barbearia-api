import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UserRole } from '@mdv-barbearia-api/shared';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ServicesController } from '../../src/modules/catalog/presentation/http/controllers/services.controller';
import { ProfessionalsController } from '../../src/modules/staff/presentation/http/controllers/professionals.controller';
import { ForbiddenError } from '../../src/shared/domain/errors';
import { resolveUserPermissions } from '../../src/shared/domain/security/resolve-user-permissions';
import { RbacGuard } from '../../src/shared/presentation/http/guards';

describe('Catalog and staff write permissions', () => {
  const guard = new RbacGuard(new Reflector());
  const routes = [
    [ServicesController, ServicesController.prototype.create],
    [ServicesController, ServicesController.prototype.update],
    [ServicesController, ServicesController.prototype.deactivate],
    [ProfessionalsController, ProfessionalsController.prototype.create],
    [ProfessionalsController, ProfessionalsController.prototype.update],
    [ProfessionalsController, ProfessionalsController.prototype.setServices],
    [ProfessionalsController, ProfessionalsController.prototype.setWorkingHours],
    [ProfessionalsController, ProfessionalsController.prototype.createTimeOff],
    [ProfessionalsController, ProfessionalsController.prototype.deleteTimeOff],
  ] as const;

  for (const [controller, handler] of routes) {
    it(`${controller.name}.${handler.name} accepts owners and rejects staff`, () => {
      const owner = {
        role: UserRole.OWNER,
        permissions: resolveUserPermissions(UserRole.OWNER, false),
      };
      assert.equal(guard.canActivate(new ExecutionContextHost([{ user: owner }], controller, handler)), true);

      for (const role of [UserRole.RECEPTION, UserRole.PROFESSIONAL]) {
        const user = { role, permissions: resolveUserPermissions(role, true) };
        const context = new ExecutionContextHost([{ user }], controller, handler);
        assert.throws(() => guard.canActivate(context), ForbiddenError);
      }
    });
  }
});
