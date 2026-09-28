import { SetMetadata } from '@nestjs/common';

/**
 * Metadata key used by the global rate-limit guard.
 */
export const RATE_LIMIT_KEY = 'rate_limit';

/**
 * Defines the metadata stored for a route-specific request-rate limit.
 *
 * @author Malak
 */
export interface RateLimitOptions {
  limit: number;
  ttlMs: number;
}

/**
 * Applies a route-specific request limit and time window consumed by the global rate-limit guard.
 *
 * @author Malak
 */
export const RateLimit = (
  limit: number,
  ttlMs: number,
) =>
  SetMetadata(RATE_LIMIT_KEY, {
    limit,
    ttlMs,
  } satisfies RateLimitOptions);
