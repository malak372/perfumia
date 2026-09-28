import {
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

import {
  applicationDefault,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';

import {
  getMessaging,
  type Messaging,
  type MulticastMessage,
} from 'firebase-admin/messaging';

import {
  PrismaService,
} from '../prisma/prisma.service.js';

/**
 * Push message data delivered to one user's active PERFUMIA installations.
 *
 * @author Malak
 */
export type FirebasePushPayload = {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, string | null | undefined>;
};

/**
 * Sends Firebase Cloud Messaging notifications to authenticated users.
 *
 * Responsibilities:
 * - Initialize the Firebase Admin SDK with Application Default Credentials.
 * - Respect the user's push-notification preference.
 * - Resolve active Firebase Installation IDs from the database.
 * - Deliver notification and data payloads in batches.
 *
 * The service remains disabled when FIREBASE_PUSH_ENABLED=false so
 * local development can run without Firebase credentials.
 *
 * @author Malak
 */
@Injectable()
export class FirebasePushService implements OnModuleInit {
  private readonly logger =
    new Logger(FirebasePushService.name);

  private readonly enabled: boolean;

  private readonly projectId: string;

  private messaging: Messaging | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.enabled =
      this.config.get<boolean>(
        'FIREBASE_PUSH_ENABLED',
        false,
      );

    this.projectId =
      this.config.get<string>(
        'FIREBASE_PROJECT_ID',
        '',
      );
  }

  /**
   * Initializes one named Firebase Admin application when push is enabled.
   */
  onModuleInit() {
    if (!this.enabled) {
      this.logger.log(
        'Firebase push notifications are disabled.',
      );

      return;
    }

    const appName =
      'perfumia-push';

    let app: App | undefined =
      getApps().find(
        (candidate) =>
          candidate.name === appName,
      );

    if (!app) {
      app =
        initializeApp(
          {
            credential:
              applicationDefault(),
            projectId:
              this.projectId,
          },
          appName,
        );
    }

    this.messaging =
      getMessaging(app);

    this.logger.log(
      `Firebase push notifications enabled for project ${this.projectId}.`,
    );
  }

  /**
   * Sends one notification to all active installations owned by a user.
   *
   * Returns delivery counters instead of throwing when Firebase delivery
   * fails so a push-provider outage never breaks an order or payment flow.
   */
  async sendToUser(
    payload: FirebasePushPayload,
  ) {
    if (
      !this.enabled ||
      !this.messaging
    ) {
      return {
        enabled: false,
        attempted: 0,
        succeeded: 0,
        failed: 0,
      };
    }

    const settings =
      await this.prisma.db.orm.public.UserSettings.first({
        userId:
          payload.userId,
      });

    if (
      settings &&
      !settings.pushNotifications
    ) {
      return {
        enabled: true,
        skipped:
          'PUSH_DISABLED_BY_USER',
        attempted: 0,
        succeeded: 0,
        failed: 0,
      };
    }

    const devices =
      await this.prisma.db.orm.public.PushDevice
        .where({
          userId:
            payload.userId,
          active:
            true,
        })
        .all();

    const fids =
      Array.from(
        new Set(
          devices
            .map(
              (device) =>
                device.firebaseInstallationId,
            )
            .filter(Boolean),
        ),
      );

    if (fids.length === 0) {
      return {
        enabled: true,
        attempted: 0,
        succeeded: 0,
        failed: 0,
      };
    }

    const data =
      Object.fromEntries(
        Object.entries(
          payload.data ?? {},
        )
          .filter(
            (
              entry,
            ): entry is [
              string,
              string,
            ] =>
              entry[1] !== null &&
              entry[1] !== undefined,
          )
          .map(
            ([key, value]) => [
              key,
              String(value),
            ],
          ),
      );

    let succeeded = 0;
    let failed = 0;

    /*
     * Firebase multicast accepts at most 500 destinations per call.
     */
    for (
      let offset = 0;
      offset < fids.length;
      offset += 500
    ) {
      const batch =
        fids.slice(
          offset,
          offset + 500,
        );

      const message: MulticastMessage = {
        tokens:
          batch,

        notification: {
          title:
            payload.title,
          body:
            payload.body,
        },

        data,

        android: {
          priority:
            'high',
        },

        apns: {
          payload: {
            aps: {
              sound:
                'default',
            },
          },
        },
      };

      try {
        const response =
          await this.messaging
            .sendEachForMulticast(
              message,
            );

        succeeded +=
          response.successCount;

        failed +=
          response.failureCount;

        if (
          response.failureCount > 0
        ) {
          this.logger.warn(
            `Firebase push batch completed with ${response.failureCount} failed destination(s).`,
          );
        }
      } catch (error) {
        failed +=
          batch.length;

        this.logger.error(
          'Firebase push delivery failed.',
          error instanceof Error
            ? error.stack
            : String(error),
        );
      }
    }

    return {
      enabled: true,
      attempted:
        fids.length,
      succeeded,
      failed,
    };
  }
}
