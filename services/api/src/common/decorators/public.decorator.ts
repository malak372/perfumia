import { SetMetadata } from '@nestjs/common';

/**
 * Metadata key used to mark routes that bypass the global authentication guard.
 */
export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks an endpoint as public so the global authentication guard does not require a bearer token.
 *
 * @author Malak
 */
export const Public = () =>
  SetMetadata(IS_PUBLIC_KEY, true);