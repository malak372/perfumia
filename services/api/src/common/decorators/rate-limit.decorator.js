import { SetMetadata } from '@nestjs/common';
export const RATE_LIMIT_KEY = 'rate_limit';
export const RateLimit = (limit, ttlMs) => SetMetadata(RATE_LIMIT_KEY, {
    limit,
    ttlMs,
});
//# sourceMappingURL=rate-limit.decorator.js.map