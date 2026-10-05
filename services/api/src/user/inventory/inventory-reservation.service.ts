import { Temporal } from 'temporal-polyfill';
import {
  BadRequestException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import {
  ConfigService,
} from '@nestjs/config';

import { db } from '../../prisma/db.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RealtimeGateway } from '../../realtime/realtime.gateway.js';
import { NotificationsService } from '../notifications/notifications.service.js';

/**
 * Database transaction type used for atomic business operations.
 *
 * @author Malak
 */
type DbTransaction = Parameters<
  Parameters<typeof db.transaction>[0]
>[0];

/**
 * Provides atomic perfume reservation, release, payment-expiry cleanup, and inventory-consistency operations.
 *
 * @author Malak
 */
@Injectable()
export class InventoryReservationService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger =
    new Logger(
      InventoryReservationService.name,
    );

  private cleanupTimer?:
    NodeJS.Timeout;

  private cleanupRunning =
    false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  /**
   * Starts periodic cleanup for expired unpaid order reservations.
   */
  onApplicationBootstrap() {
    this.cleanupTimer =
      setInterval(
        () => {
          void this.cleanupExpiredReservations();
        },
        60_000,
      );

    this.cleanupTimer.unref();

    void this.cleanupExpiredReservations();
  }

  /**
   * Stops the reservation-cleanup timer during application shutdown.
   */
  onModuleDestroy() {
    if (this.cleanupTimer) {
      clearInterval(
        this.cleanupTimer,
      );
    }
  }

  /**
   * Atomically reserves one available perfume unit and records the inventory movement inside the supplied transaction.
   */
  async reserveInTransaction(
    tx: DbTransaction,
    perfumeId: string,
    orderId: string,
    orderNumber: string,
  ) {
    const bins =
      await tx.orm.public.Bin
        .where({
          perfumeId,
        })
        .orderBy((bin) =>
          bin.code.asc(),
        )
        .all();

    for (
      const bin
      of bins
    ) {
      const reservePlan =
        this.prisma.db.raw.sql`
          UPDATE "bin"
          SET
            "reservedQuantity" = "reservedQuantity" + 1,
            "updatedAt" = NOW()
          WHERE
            "id" = CAST(${bin.id} AS uuid)
            AND "perfumeId" = CAST(${perfumeId} AS uuid)
            AND "reservedQuantity" < "quantity"
        `.affectedCount().build();

      const {
        affectedRows,
      } =
        await tx.execute(
          reservePlan,
        );

      if (
        affectedRows !== 1
      ) {
        continue;
      }

      await tx.orm.public.InventoryMovement.create({
        binId:
          bin.id,
        perfumeId,
        orderId,
        type:
          'RESERVE',
        stockDelta:
          0,
        reservedDelta:
          1,
        note:
          `Reserved for ${orderNumber}`,
      });

      return bin;
    }

    throw new BadRequestException(
      'Selected perfume is out of stock',
    );
  }

  /**
   * Releases a reserved perfume unit and records the corresponding inventory movement.
   */
  async releaseInTransaction(
    tx: DbTransaction,
    order: {
      id: string;
      orderNumber: string;
      selectedPerfumeId: string;
    },
    reason: string,
  ) {
    const job =
      await tx.orm.public.HardwareJob.first({
        orderId:
          order.id,
      });

    if (!job) {
      return false;
    }

    const existingPick =
      await tx.orm.public.InventoryMovement.first({
        orderId:
          order.id,
        type:
          'PICK',
      });

    if (existingPick) {
      return false;
    }

    const releasePlan =
      this.prisma.db.raw.sql`
        UPDATE "bin"
        SET
          "reservedQuantity" = "reservedQuantity" - 1,
          "updatedAt" = NOW()
        WHERE
          "id" = CAST(${job.targetBinId} AS uuid)
          AND "reservedQuantity" > 0
      `.affectedCount().build();

    const {
      affectedRows,
    } =
      await tx.execute(
        releasePlan,
      );

    if (
      affectedRows === 1
    ) {
      await tx.orm.public.InventoryMovement.create({
        binId:
          job.targetBinId,
        perfumeId:
          order.selectedPerfumeId,
        orderId:
          order.id,
        type:
          'RELEASE',
        stockDelta:
          0,
        reservedDelta:
          -1,
        note:
          reason,
      });
    }

    await tx.orm.public.HardwareJob
      .where({
        id:
          job.id,
      })
      .update({
        status:
          'CANCELLED',
      });

    await tx.orm.public.HardwareJobEvent.create({
      jobId:
        job.id,
      status:
        'CANCELLED',
      message:
        reason,
    });

    return (
      affectedRows === 1
    );
  }

  /**
   * Cancels expired unpaid orders and releases their outstanding inventory reservations.
   */
  async cleanupExpiredReservations() {
    if (
      this.cleanupRunning
    ) {
      return;
    }

    this.cleanupRunning =
      true;

    try {
      const configuredMinutes =
        Number(
          this.config.get<string>(
            'ORDER_RESERVATION_MINUTES',
            '15',
          ),
        );

      const expirationMinutes =
        Number.isFinite(
          configuredMinutes,
        ) &&
        configuredMinutes >= 5
          ? configuredMinutes
          : 15;

      const cutoff =
        Temporal.Now.instant().subtract({
          minutes:
            expirationMinutes,
        });

      const expiredOrders =
        await this.prisma.db.orm.public.Order
          .where({
            status:
              'PENDING_PAYMENT',
          })
          .where((order) =>
            order.createdAt.lt(
              cutoff,
            ),
          )
          .orderBy((order) =>
            order.createdAt.asc(),
          )
          .limit(100)
          .all();

      for (
        const order
        of expiredOrders
      ) {
        const canCancel =
          await this.cancelOpenPaymentsForOrder(
            order.id,
          );

        if (!canCancel) {
          continue;
        }

        const result =
          await this.prisma.db.transaction(async (tx) => {
            const current =
              await tx.orm.public.Order
                .where({
                  id:
                    order.id,
                  status:
                    'PENDING_PAYMENT',
                })
                .where((row) =>
                  row.createdAt.lt(
                    cutoff,
                  ),
                )
                .first();

            if (!current) {
              return null;
            }

            const cancelled =
              await tx.orm.public.Order
                .where({
                  id:
                    current.id,
                  status:
                    'PENDING_PAYMENT',
                })
                .update({
                  status:
                    'CANCELLED',
                });

            if (!cancelled) {
              return null;
            }

            await this.releaseInTransaction(
              tx,
              current,
              `Released after payment timeout for ${current.orderNumber}`,
            );

            await tx.orm.public.Payment
              .where({
                orderId:
                  current.id,
              })
              .where((payment) =>
                payment.status.in([
                  'PENDING',
                  'PROCESSING',
                ]),
              )
              .updateAndCount({
                status:
                  'CANCELLED',
              });

            const notification =
              current.userId
                ? await this.notifications.createInTransaction(
                    tx,
                    {
                      userId:
                        current.userId,
                      orderId:
                        current.id,
                      type:
                        'ORDER',
                      title:
                        'Order expired',
                      message:
                        `Order ${current.orderNumber} was cancelled because payment was not completed in time.`,
                      dedupeKey:
                        `order-timeout:${current.id}`,
                    },
                  )
                : null;

            return {
              order:
                cancelled,
              notification,
            };
          });

        if (result) {
          this.notifications.emit(
            result.notification,
          );

          this.realtime.emitOrderStatus(
            result.order.id,
            result.order.userId,
            {
              orderId:
                result.order.id,
              orderNumber:
                result.order.orderNumber,
              status:
                result.order.status,
              hardwareStatus:
                'CANCELLED',
            },
          );
        }
      }
    } catch (error) {
      this.logger.error(
        'Failed to clean expired order reservations',
        error instanceof Error
          ? error.stack
          : String(error),
      );
    } finally {
      this.cleanupRunning =
        false;
    }
  }

  /**
   * Cancels locally open payments when an order is being cancelled or expired.
   */
  async cancelOpenPaymentsForOrder(
    orderId: string,
  ) {
    const payments =
      await this.prisma.db.orm.public.Payment
        .where({
          orderId,
        })
        .where((payment) =>
          payment.status.in([
            'PENDING',
            'PROCESSING',
          ]),
        )
        .all();

    if (!payments.length) {
      return true;
    }

    const secret =
      this.config.get<string>(
        'STRIPE_SECRET_KEY',
      );

    if (!secret) {
      return false;
    }

    for (
      const payment
      of payments
    ) {
      if (
        !payment.stripePaymentIntentId
      ) {
        continue;
      }

      const intentUrl =
        `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(payment.stripePaymentIntentId)}`;

      const currentResponse =
        await fetch(
          intentUrl,
          {
            headers: {
              Authorization:
                `Bearer ${secret}`,
            },
          },
        );

      if (!currentResponse.ok) {
        return false;
      }

      const currentIntent =
        await currentResponse.json() as any;

      if (
        currentIntent.status ===
        'succeeded'
      ) {
        return false;
      }

      if (
        currentIntent.status ===
        'canceled'
      ) {
        continue;
      }

      const response =
        await fetch(
          `${intentUrl}/cancel`,
          {
            method:
              'POST',
            headers: {
              Authorization:
                `Bearer ${secret}`,
              'Content-Type':
                'application/x-www-form-urlencoded',
              'Idempotency-Key':
                `perfumia:expire:${payment.id}`,
            },
          },
        );

      if (!response.ok) {
        return false;
      }
    }

    return true;
  }
}
