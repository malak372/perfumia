import { SetMetadata } from '@nestjs/common';

/**
 * Metadata key used by the global authentication guard for optional authentication.
 */
export const OPTIONAL_AUTH_KEY = 'optionalAuth';

/**
 * Marks an endpoint as accessible without authentication while still accepting and validating a supplied bearer token.
 *
 * @author Malak
 */
export const OptionalAuth = () =>
  SetMetadata(OPTIONAL_AUTH_KEY, true);
