import { Temporal } from 'temporal-polyfill';
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { EmailService } from '../../email/email.service.js';
import { FirebasePushService } from '../../firebase/firebase-push.service.js';

import { db } from '../../prisma/db.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RealtimeGateway } from '../../realtime/realtime.gateway.js';

/**
 * Database transaction type used for atomic business operations.
 *
 * @author Malak
 */
type DbTransaction = Parameters<
  Parameters<typeof db.transaction>[0]
>[0];

/**
 * Supported in-app notification categories.
 *
 * @author Malak
 */
type NotificationType =
  | 'ORDER'
  | 'PAYMENT'
  | 'SUPPORT'
  | 'SYSTEM'
  | 'PROMOTION';

/**
 * Defines the create notification input type.
 *
 * @author Malak
 */
type CreateNotificationInput = {
  userId: string;
  orderId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  dedupeKey?: string | null;
};

/**
 * Creates, stores, delivers, and updates user notifications while respecting user notification preferences.
 *
 * @author Malak
 */
@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly firebasePush: FirebasePushService,
    private readonly email: EmailService,
  ) {}

  /**
   * Returns the authenticated user notification feed ordered by newest first.
   */
  async list(userId: string) {
    return this.prisma.db.orm.public.Notification
      .where({ userId })
      .orderBy((notification) =>
        notification.createdAt.desc(),
      )
      .all();
  }

  /**
   * Marks one owned notification as read.
   */
  async markRead(
    userId: string,
    id: string,
  ) {
    const notification =
      await this.prisma.db.orm.public.Notification.first({
        id,
        userId,
      });

    if (!notification) {
      throw new NotFoundException(
        'Notification not found',
      );
    }

    return this.prisma.db.orm.public.Notification
      .where({ id, userId })
      .update({
        read: true,
        readAt:
          Temporal.Now.instant(),
      });
  }

  /**
   * Marks all unread notifications owned by a user as read in bulk.
   */
  async markAllRead(userId: string) {
    const updated =
      await this.prisma.db.orm.public.Notification
        .where({
          userId,
          read: false,
        })
        .updateAndCount({
          read: true,
          readAt:
            Temporal.Now.instant(),
        });

    return {
      updated,
    };
  }

  /**
   * Creates and emits a notification using the normal database client.
   */
  async create(
    input: CreateNotificationInput,
  ) {
    const notification =
      await this.createWithStore(
        this.prisma.db,
        input,
      );

    this.emit(notification);

    return notification;
  }

  /**
   * Creates a notification inside an existing database transaction.
   */
  async createInTransaction(
    tx: DbTransaction,
    input: CreateNotificationInput,
  ) {
    return this.createWithStore(
      tx,
      input,
    );
  }

  /**
   * Emits a persisted notification through the realtime gateway.
   */
  emit(
    notification:
      | {
          id: string;
          userId: string;
          orderId?: string | null;
          type: string;
          title: string;
          message: string;
          read: boolean;
          readAt?: unknown;
          createdAt: unknown;
        }
      | null
      | undefined,
  ) {
    if (!notification) {
      return;
    }

    this.realtime.emitToUser(
      notification.userId,
      'notification.created',
      notification,
    );

    /*
     * Push delivery is intentionally fire-and-forget.
     *
     * A Firebase outage must never roll back or fail the business event
     * that already created the notification.
     */
    void this.firebasePush.sendToUser({
      userId:
        notification.userId,
      title:
        notification.title,
      body:
        notification.message,
      data: {
        notificationId:
          notification.id,
        type:
          notification.type,
        orderId:
          notification.orderId ??
          null,
      },
    }).catch(() => undefined);

    /*
     * Transactional email delivery is also fire-and-forget.
     *
     * Email provider failures are isolated from the already committed
     * business event and persisted in application logs for diagnostics.
     */
    void this.email.sendNotification({
      userId:
        notification.userId,
      orderId:
        notification.orderId ??
        null,
      type:
        notification.type,
      title:
        notification.title,
      message:
        notification.message,
    }).catch(() => undefined);
  }

  /**
   * Creates a notification using the supplied database store after checking user preferences.
   */
  private async createWithStore(
    store: Pick<DbTransaction, 'orm'> | PrismaService['db'],
    input: CreateNotificationInput,
  ) {
    const enabled =
      await this.isCategoryEnabled(
        store,
        input.userId,
        input.type,
      );

    if (!enabled) {
      return null;
    }

    if (input.dedupeKey) {
      const existing =
        await store.orm.public.Notification.first({
          dedupeKey: input.dedupeKey,
        });

      if (existing) {
        return null;
      }
    }

    try {
      return await store.orm.public.Notification.create({
      userId: input.userId,
      orderId:
        input.orderId ?? null,
      type: input.type,
      title: input.title,
      message: input.message,
      dedupeKey:
        input.dedupeKey ?? null,
      read: false,
      });
    } catch (error) {
      if (input.dedupeKey) {
        const existing =
          await store.orm.public.Notification.first({
            dedupeKey: input.dedupeKey,
          });

        if (existing) {
          return null;
        }
      }

      throw error;
    }
  }

  /**
   * Determines whether a notification category is enabled in the user settings.
   */
  private async isCategoryEnabled(
    store: Pick<DbTransaction, 'orm'> | PrismaService['db'],
    userId: string,
    type: NotificationType,
  ) {
    if (type === 'SYSTEM') {
      return true;
    }

    const settings =
      await store.orm.public.UserSettings.first({
        userId,
      });

    if (!settings) {
      return type !== 'PROMOTION';
    }

    if (type === 'ORDER') {
      return settings.orderUpdates;
    }

    if (type === 'PAYMENT') {
      return settings.paymentUpdates;
    }

    if (type === 'SUPPORT') {
      return settings.supportUpdates;
    }

    if (type === 'PROMOTION') {
      return settings.marketingNotifications;
    }

    return true;
  }
}
