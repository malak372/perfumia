import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';

import {
  Temporal,
} from 'temporal-polyfill';

import { PrismaService } from '../prisma/prisma.service.js';

const FAILED_ATTEMPTS_BEFORE_LOCK = 5;

const LOCK_MINUTES = [
  1,
  5,
  15,
  30,
  60,
];

/**
 * Subset of user fields required by the progressive login-lock service.
 *
 * @author Malak
 */
type LockableUser = {
  id: string;
  failedLoginAttempts: number;
  lockLevel: number;
  lockedUntil: unknown | null;
};

/**
 * Manages progressive login lockouts for repeated failed authentication attempts.
 *
 * Responsibilities:
 * - Reject login attempts while an account is locked.
 * - Record failed attempts and increase the lock duration progressively.
 * - Reset lock state after successful authentication.
 *
 * @author Malak
 */
@Injectable()
export class AuthLockService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Rejects authentication when the account is still inside an active lock window.
   */
  assertNotLocked(
    user: LockableUser,
  ) {
    if (!user.lockedUntil) {
      return;
    }

    const lockedUntil =
      Temporal.Instant.from(
        String(
          user.lockedUntil,
        ),
      );

    const now =
      Temporal.Now.instant();

    const stillLocked =
      Temporal.Instant.compare(
        lockedUntil,
        now,
      ) > 0;

    if (!stillLocked) {
      return;
    }

    throw new BadRequestException(
      `Account temporarily locked until ${lockedUntil.toString()}`,
    );
  }

  /**
   * Records a failed login attempt and applies the next progressive lock when the threshold is reached.
   */
  async recordFailure(
    user: LockableUser,
  ) {
    const now =
      Temporal.Now.instant();

    const nextFailedAttempts =
      user.failedLoginAttempts + 1;

    /*
     * Not at the locking threshold yet.
     */
    if (
      nextFailedAttempts <
      FAILED_ATTEMPTS_BEFORE_LOCK
    ) {
      await this.prisma.db.orm.public.User
        .where({
          id: user.id,
        })
        .update({
          failedLoginAttempts:
            nextFailedAttempts,

          lastFailedLoginAt:
            now,

          // Old expired lock is no longer relevant.
          lockedUntil:
            null,
        });

      return {
        locked: false,
        failedLoginAttempts:
          nextFailedAttempts,
      };
    }

    /*
     * Threshold reached:
     *
     * lock 1 -> 1 min
     * lock 2 -> 5 min
     * lock 3 -> 15 min
     * lock 4 -> 30 min
     * lock 5+ -> 60 min
     */
    const nextLevel =
      Math.min(
        user.lockLevel + 1,
        LOCK_MINUTES.length,
      );

    const minutes =
      LOCK_MINUTES[
        nextLevel - 1
      ]!;

    const lockedUntil =
      now.add({
        minutes,
      });

    await this.prisma.db.orm.public.User
      .where({
        id: user.id,
      })
      .update({
        failedLoginAttempts: 0,

        lockLevel:
          nextLevel,

        lockedUntil,

        lastFailedLoginAt:
          now,
      });

    return {
      locked: true,
      lockLevel:
        nextLevel,
      lockMinutes:
        minutes,
      lockedUntil:
        lockedUntil.toString(),
    };
  }

  /**
   * Clears failed-attempt and lock state after successful authentication.
   */
  async reset(
    userId: string,
  ) {
    await this.prisma.db.orm.public.User
      .where({
        id: userId,
      })
      .update({
        failedLoginAttempts: 0,
        lockLevel: 0,
        lockedUntil: null,
        lastFailedLoginAt: null,
      });
  }
}