import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  RATE_LIMIT_KEY,
  type RateLimitOptions,
} from '../decorators/rate-limit.decorator.js';

/**
 * Defines the rate limit bucket data contract.
 *
 * @author Malak
 */
interface RateLimitBucket {
  count: number;
  resetAt: number;
}

/**
 * Applies metadata-driven request throttling to protect public and sensitive endpoints from abusive request rates.
 *
 * @author Malak
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, RateLimitBucket>();

  constructor(
    private readonly reflector: Reflector,
  ) {}

  /**
   * Handles can activate for the rate limit workflow.
   */
  canActivate(context: ExecutionContext): boolean {
    const options =
      this.reflector.getAllAndOverride<RateLimitOptions>(
        RATE_LIMIT_KEY,
        [
          context.getHandler(),
          context.getClass(),
        ],
      );

    if (!options) {
      return true;
    }

    const request = context.switchToHttp().getRequest<any>();
    const response = context.switchToHttp().getResponse<any>();

    const ip =
      request.ip ??
      request.socket?.remoteAddress ??
      'unknown';

    const controller = context.getClass().name;
    const handler = context.getHandler().name;
    const key = `${ip}:${controller}:${handler}`;
    const now = Date.now();

    let bucket = this.buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = {
        count: 0,
        resetAt: now + options.ttlMs,
      };
      this.buckets.set(key, bucket);
    }

    bucket.count += 1;

    const remaining = Math.max(
      0,
      options.limit - bucket.count,
    );

    response.setHeader(
      'X-RateLimit-Limit',
      String(options.limit),
    );
    response.setHeader(
      'X-RateLimit-Remaining',
      String(remaining),
    );
    response.setHeader(
      'X-RateLimit-Reset',
      String(Math.ceil(bucket.resetAt / 1000)),
    );

    if (this.buckets.size > 10_000) {
      for (const [bucketKey, value] of this.buckets) {
        if (value.resetAt <= now) {
          this.buckets.delete(bucketKey);
        }
      }
    }

    if (bucket.count > options.limit) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((bucket.resetAt - now) / 1000),
      );

      response.setHeader(
        'Retry-After',
        String(retryAfterSeconds),
      );

      throw new HttpException(
        'Too many requests. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
