import { Temporal } from 'temporal-polyfill';
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  FirebasePushService,
} from '../../firebase/firebase-push.service.js';

import {
  PrismaService,
} from '../../prisma/prisma.service.js';

import {
  RegisterPushDeviceDto,
} from './dto/register-push-device.dto.js';

import {
  RemovePushDeviceDto,
} from './dto/remove-push-device.dto.js';

/**
 * Manages Firebase installations associated with authenticated PERFUMIA users.
 *
 * @author Malak
 */
@Injectable()
export class PushDevicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly firebasePush: FirebasePushService,
  ) {}

  /**
   * Returns push installations registered to the authenticated user.
   */
  async list(
    userId: string,
  ) {
    return this.prisma.db.orm.public.PushDevice
      .where({
        userId,
      })
      .orderBy(
        (device) =>
          device.createdAt.desc(),
      )
      .all();
  }

  /**
   * Registers a Firebase Installation ID or transfers the installation
   * to the currently authenticated account after an account switch.
   */
  async register(
    userId: string,
    dto: RegisterPushDeviceDto,
  ) {
    const fid =
      dto.firebaseInstallationId.trim();

    const now =
      Temporal.Now.instant();

    const existing =
      await this.prisma.db.orm.public.PushDevice.first({
        firebaseInstallationId:
          fid,
      });

    if (existing) {
      return this.prisma.db.orm.public.PushDevice
        .where({
          id:
            existing.id,
        })
        .update({
          userId,
          platform:
            dto.platform,
          firebaseAppId:
            dto.firebaseAppId ??
            existing.firebaseAppId ??
            null,
          active:
            true,
          lastSeenAt:
            now,
        });
    }

    return this.prisma.db.orm.public.PushDevice.create({
      userId,
      firebaseInstallationId:
        fid,
      firebaseAppId:
        dto.firebaseAppId ??
        null,
      platform:
        dto.platform,
      active:
        true,
      lastSeenAt:
        now,
    });
  }

  /**
   * Deactivates one Firebase installation for the authenticated user.
   *
   * The row is kept for audit/debugging instead of being physically deleted.
   */
  async deactivate(
    userId: string,
    dto: RemovePushDeviceDto,
  ) {
    const device =
      await this.prisma.db.orm.public.PushDevice.first({
        userId,
        firebaseInstallationId:
          dto.firebaseInstallationId.trim(),
      });

    if (!device) {
      throw new NotFoundException(
        'Push device not found',
      );
    }

    await this.prisma.db.orm.public.PushDevice
      .where({
        id:
          device.id,
        userId,
      })
      .update({
        active:
          false,
        lastSeenAt:
          Temporal.Now.instant(),
      });

    return {
      success: true,
    };
  }

  /**
   * Sends a real Firebase push message to the current user's active devices.
   *
   * This endpoint is intended for integration testing after Firebase setup.
   */
  async sendTest(
    userId: string,
  ) {
    return this.firebasePush.sendToUser({
      userId,
      title:
        'PERFUMIA',
      body:
        'Firebase push notifications are connected successfully.',
      data: {
        type:
          'SYSTEM',
        source:
          'push-test',
      },
    });
  }
}
