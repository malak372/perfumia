import { Temporal } from 'temporal-polyfill';
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';

const GUEST_TOKEN_TTL_HOURS = 24;

/**
 * Creates secure guest credentials and verifies hashed guest ownership tokens without storing the raw token.
 *
 * @author Malak
 */
@Injectable()
export class GuestAccessService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Generates a cryptographically secure guest token, its hash, and expiration metadata.
   */
  createCredentials() {
    const token = randomBytes(32).toString('base64url');

    return {
      token,
      hash: this.hash(token),
      expiresAt: Temporal.Now.instant().add({
        hours: GUEST_TOKEN_TTL_HOURS,
      }),
    };
  }

  /**
   * Verifies that a raw guest token owns the requested gift preference.
   */
  async assertPreferenceToken(
    preferenceId: string,
    token?: string,
  ) {
    if (!token) {
      throw new UnauthorizedException(
        'Guest access token is required',
      );
    }

    const preference =
      await this.prisma.db.orm.public.GiftPreference.first({
        id: preferenceId,
      });

    if (
      !preference ||
      !preference.guestTokenHash ||
      !preference.guestTokenExpiresAt
    ) {
      throw new UnauthorizedException(
        'Invalid guest access token',
      );
    }

    if (
      Temporal.Instant.compare(
        preference.guestTokenExpiresAt,
        Temporal.Now.instant(),
      ) <= 0
    ) {
      throw new UnauthorizedException(
        'Guest access token has expired',
      );
    }

    const actual = Buffer.from(
      this.hash(token),
      'hex',
    );
    const expected = Buffer.from(
      preference.guestTokenHash,
      'hex',
    );

    if (
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      throw new UnauthorizedException(
        'Invalid guest access token',
      );
    }

    return preference;
  }

  /**
   * Hashes a raw guest token before database comparison or storage.
   */
  private hash(token: string) {
    return createHash('sha256')
      .update(token)
      .digest('hex');
  }
}
