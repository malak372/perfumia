export declare const RATE_LIMIT_KEY = "rate_limit";
export interface RateLimitOptions {
    limit: number;
    ttlMs: number;
}
export declare const RateLimit: (limit: number, ttlMs: number) => import("@nestjs/common").CustomDecorator<string>;
