import { SetMetadata } from '@nestjs/common';

import { Role } from '../enums/role.enum.js';

/**
 * Metadata key used by the role guard.
 */
export const ROLES_KEY = 'roles';

/**
 * Restricts an endpoint to one or more application roles.
 *
 * @author Malak
 */
export const Roles = (...roles: Role[]) =>
  SetMetadata(ROLES_KEY, roles);