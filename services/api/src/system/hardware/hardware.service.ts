import { Temporal } from 'temporal-polyfill';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConfigService,
} from '@nestjs/config';

import { db } from '../../prisma/db.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RealtimeGateway } from '../../realtime/realtime.gateway.js';
import { NotificationsService } from '../../user/notifications/notifications.service.js';
import { PersonalizationService } from '../../user/personalization/personalization.service.js';
import { ReportHardwareErrorDto } from './dto/report-hardware-error.dto.js';
import { UpdateHardwareStatusDto } from './dto/update-hardware-status.dto.js';

/**
 * Database transaction type used for atomic business operations.
 *
 * @author Malak
 */
type DbTransaction = Parameters<
  Parameters<typeof db.transaction>[0]
>[0];

/**
 * Supported hardware execution status values.
 *
 * @author Malak
 */
type HardwareStatus =
  | 'WAITING'
  | 'VERIFYING'
  | 'PICKING'
  | 'PLACING'
  | 'CLOSING'
  | 'PRINTING'
  | 'WAXING'
  | 'DONE'
  | 'ERROR'
  | 'CANCELLED';

const NEXT_STATUS:
  Partial<Record<
    HardwareStatus,
    HardwareStatus
  >> = {
    WAITING:
      'VERIFYING',
    VERIFYING:
      'PICKING',
    PICKING:
      'PLACING',
    PLACING:
      'CLOSING',
    CLOSING:
      'PRINTING',
    PRINTING:
      'WAXING',
    WAXING:
      'DONE',
  };

/**
 * Coordinates hardware job execution, validates state transitions, records hardware events, updates order status, and consumes reserved inventory.
 *
 * @author Malak
 */
@Injectable()
export class HardwareService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeGateway,
    private readonly personalization: PersonalizationService,
  ) {}

  /**
   * Claims the oldest eligible waiting hardware job so only one device executes it.
   */
  async claimNextJob() {
    const candidates =
      await this.prisma.db.orm.public.HardwareJob
        .where({
          status:
            'WAITING',
        })
        .orderBy((job) =>
          job.createdAt.asc(),
        )
        .limit(20)
        .all();

    for (
      const candidate
      of candidates
    ) {
      const claimed =
        await this.prisma.db.transaction(async (tx) => {
          const job =
            await tx.orm.public.HardwareJob.first({
              id:
                candidate.id,
              status:
                'WAITING',
            });

          if (!job) {
            return null;
          }

          const order =
            await tx.orm.public.Order.first({
              id:
                job.orderId,
              status:
                'QUEUED',
            });

          if (!order) {
            return null;
          }

          const updatedJob =
            await tx.orm.public.HardwareJob
              .where({
                id:
                  job.id,
                status:
                  'WAITING',
              })
              .update({
                status:
                  'VERIFYING',
                startedAt:
                  job.startedAt ??
                  Temporal.Now.instant(),
                errorCode:
                  null,
                errorMessage:
                  null,
              });

          if (!updatedJob) {
            return null;
          }

          const updatedOrder =
            await tx.orm.public.Order
              .where({
                id:
                  order.id,
                status:
                  'QUEUED',
              })
              .update({
                status:
                  'PROCESSING',
              });

          if (!updatedOrder) {
            throw new BadRequestException(
              'Order is no longer queued',
            );
          }

          await tx.orm.public.HardwareJobEvent.create({
            jobId:
              updatedJob.id,
            status:
              'VERIFYING',
            message:
              'Hardware job claimed and verification started.',
          });

          const notification =
            order.userId
              ? await this.notifications.createInTransaction(
                  tx,
                  {
                    userId:
                      order.userId,
                    orderId:
                      order.id,
                    type:
                      'ORDER',
                    title:
                      'Order processing started',
                    message:
                      `Order ${order.orderNumber} is now being prepared.`,
                    dedupeKey:
                      `order-processing:${order.id}`,
                  },
                )
              : null;

          return {
            job:
              updatedJob,
            order:
              updatedOrder,
            notification,
          };
        });

      if (!claimed) {
        continue;
      }

      this.notifications.emit(
        claimed.notification,
      );

      this.emitStatuses(
        claimed.job,
        claimed.order,
      );

      return this.getJobPayload(
        claimed.job.id,
      );
    }

    return {
      job:
        null,
    };
  }

  /**
   * Builds the hardware execution payload, including target-bin and personalization data.
   */
  async getJobPayload(
    jobId: string,
  ) {
    const job =
      await this.prisma.db.orm.public.HardwareJob
        .include('targetBin')
        .where({
          id:
            jobId,
        })
        .first();

    if (!job) {
      throw new NotFoundException(
        'Hardware job not found',
      );
    }

    let order =
      await this.prisma.db.orm.public.Order
        .include('selectedPerfume')
        .include('preference')
        .include('giftMessage')
        .where({
          id:
            job.orderId,
        })
        .first();

    if (!order) {
      throw new NotFoundException(
        'Order not found',
      );
    }

    if (
      !order.giftMessage ||
      !order.giftMessage.qrUrl
    ) {
      await this.prisma.db.transaction(async (tx) => {
        await this.personalization.createForOrderInTransaction(
          tx,
          {
            orderId:
              order!.id,
            type:
              order!.giftMessage?.type ??
              'NONE',
            messageText:
              order!.giftMessage?.messageText ??
              null,
          },
        );
      });

      order =
        await this.prisma.db.orm.public.Order
          .include('selectedPerfume')
          .include('preference')
          .include('giftMessage')
          .where({
            id:
              job.orderId,
          })
          .first();

      if (!order) {
        throw new NotFoundException(
          'Order not found',
        );
      }
    }

    const qrUrl =
      order.giftMessage?.qrUrl;

    if (!qrUrl) {
      throw new BadRequestException(
        'Gift QR could not be prepared',
      );
    }

    return {
      job: {
        id:
          job.id,
        status:
          job.status,
        retryCount:
          job.retryCount,
        startedAt:
          job.startedAt,
        targetBin: {
          id:
            job.targetBin.id,
          code:
            job.targetBin.code,
          row:
            job.targetBin.row,
          column:
            job.targetBin.column,
          markerType:
            job.targetBin.markerType,
          markerValue:
            job.targetBin.markerValue,
        },
      },
      order: {
        id:
          order.id,
        orderNumber:
          order.orderNumber,
        status:
          order.status,
        perfume: {
          id:
            order.selectedPerfume.id,
          sku:
            order.selectedPerfume.sku,
          name:
            order.selectedPerfume.name,
          brand:
            order.selectedPerfume.brand,
        },
      },
      verification: {
        expectedPerfumeId:
          order.selectedPerfume.id,
        expectedSku:
          order.selectedPerfume.sku,
        expectedMarkerType:
          job.targetBin.markerType,
        expectedMarkerValue:
          job.targetBin.markerValue,
      },
      personalization:
        this.personalization.buildPrinterPayload({
          recipientName:
            order.preference?.recipientName ??
            null,
          qrUrl,
        }),
    };
  }

  /**
   * Validates and records a hardware state transition and applies related order/inventory effects.
   */
  async updateStatus(
    jobId: string,
    dto: UpdateHardwareStatusDto,
  ) {
    const result =
      await this.prisma.db.transaction(async (tx) => {
        const job =
          await tx.orm.public.HardwareJob.first({
            id:
              jobId,
          });

        if (!job) {
          throw new NotFoundException(
            'Hardware job not found',
          );
        }

        const currentStatus =
          job.status as HardwareStatus;

        const requestedStatus =
          dto.status as HardwareStatus;

        if (
          currentStatus ===
          requestedStatus
        ) {
          const order =
            await tx.orm.public.Order.first({
              id:
                job.orderId,
            });

          return {
            job,
            order,
            notification:
              null,
            idempotent:
              true,
          };
        }

        const expected =
          NEXT_STATUS[
            currentStatus
          ];

        if (
          expected !==
          requestedStatus
        ) {
          throw new BadRequestException(
            `Invalid hardware transition: ${currentStatus} -> ${requestedStatus}`,
          );
        }

        const order =
          await tx.orm.public.Order.first({
            id:
              job.orderId,
          });

        if (!order) {
          throw new NotFoundException(
            'Order not found',
          );
        }

        if (
          currentStatus ===
            'PICKING' &&
          requestedStatus ===
            'PLACING'
        ) {
          await this.consumeReservedPerfume(
            tx,
            job,
            order,
          );
        }

        const updatedJob =
          await tx.orm.public.HardwareJob
            .where({
              id:
                job.id,
              status:
                currentStatus,
            })
            .update({
              status:
                requestedStatus,
              completedAt:
                requestedStatus ===
                'DONE'
                  ? Temporal.Now.instant()
                  : job.completedAt,
            });

        if (!updatedJob) {
          throw new BadRequestException(
            'Hardware job changed concurrently. Retry with the latest status.',
          );
        }

        const orderStatus =
          requestedStatus ===
          'DONE'
            ? 'COMPLETED'
            : 'PROCESSING';

        const updatedOrder =
          await tx.orm.public.Order
            .where({
              id:
                order.id,
            })
            .update({
              status:
                orderStatus,
            });

        await tx.orm.public.HardwareJobEvent.create({
          jobId:
            job.id,
          status:
            requestedStatus,
          message:
            dto.message ?? null,
          details:
            dto.details as any ??
            null,
        });

        const notification =
          requestedStatus ===
            'DONE' &&
          order.userId
            ? await this.notifications.createInTransaction(
                tx,
                {
                  userId:
                    order.userId,
                  orderId:
                    order.id,
                  type:
                    'ORDER',
                  title:
                    'Gift ready',
                  message:
                    `Order ${order.orderNumber} has completed preparation.`,
                  dedupeKey:
                    `order-completed:${order.id}`,
                },
              )
            : null;

        return {
          job:
            updatedJob,
          order:
            updatedOrder,
          notification,
          idempotent:
            false,
        };
      });

    this.notifications.emit(
      result.notification,
    );

    if (
      result.order
    ) {
      this.emitStatuses(
        result.job,
        result.order,
      );
    }

    return {
      id:
        result.job.id,
      status:
        result.job.status,
      orderStatus:
        result.order?.status ??
        null,
      idempotent:
        result.idempotent,
    };
  }

  /**
   * Records a hardware failure, error metadata, and realtime status updates.
   */
  async reportError(
    jobId: string,
    dto: ReportHardwareErrorDto,
  ) {
    const result =
      await this.prisma.db.transaction(async (tx) => {
        const job =
          await tx.orm.public.HardwareJob.first({
            id:
              jobId,
          });

        if (!job) {
          throw new NotFoundException(
            'Hardware job not found',
          );
        }

        if (
          [
            'DONE',
            'CANCELLED',
          ].includes(
            job.status,
          )
        ) {
          throw new BadRequestException(
            'A finished hardware job cannot be marked as error',
          );
        }

        const order =
          await tx.orm.public.Order.first({
            id:
              job.orderId,
          });

        if (!order) {
          throw new NotFoundException(
            'Order not found',
          );
        }

        if (
          job.status ===
          'ERROR'
        ) {
          return {
            job,
            order,
            notification:
              null,
            idempotent:
              true,
          };
        }

        const retryCount =
          job.retryCount + 1;

        const updatedJob =
          await tx.orm.public.HardwareJob
            .where({
              id:
                job.id,
            })
            .update({
              status:
                'ERROR',
              retryCount,
              errorCode:
                dto.errorCode,
              errorMessage:
                dto.errorMessage,
            });

        const updatedOrder =
          await tx.orm.public.Order
            .where({
              id:
                order.id,
            })
            .update({
              status:
                'FAILED',
            });

        if (!updatedJob || !updatedOrder) {
          throw new BadRequestException(
            'Hardware job or order changed concurrently',
          );
        }

        await tx.orm.public.HardwareJobEvent.create({
          jobId:
            job.id,
          status:
            'ERROR',
          message:
            dto.errorMessage,
          details: {
            errorCode:
              dto.errorCode,
            ...(dto.details ?? {}),
          } as any,
        });

        const notification =
          order.userId
            ? await this.notifications.createInTransaction(
                tx,
                {
                  userId:
                    order.userId,
                  orderId:
                    order.id,
                  type:
                    'ORDER',
                  title:
                    'Order processing issue',
                  message:
                    `Order ${order.orderNumber} needs attention during preparation.`,
                  dedupeKey:
                    `hardware-error:${job.id}:${retryCount}`,
                },
              )
            : null;

        return {
          job:
            updatedJob,
          order:
            updatedOrder,
          notification,
        };
      });

    this.notifications.emit(
      result.notification,
    );

    this.emitStatuses(
      result.job,
      result.order,
    );

    return {
      id:
        result.job.id,
      status:
        result.job.status,
      retryCount:
        result.job.retryCount,
      errorCode:
        result.job.errorCode,
      errorMessage:
        result.job.errorMessage,
    };
  }

  /**
   * Moves an eligible failed hardware job back into the execution queue.
   */
  async retry(
    jobId: string,
  ) {
    const maxRetries =
      this.maxRetries();

    const result =
      await this.prisma.db.transaction(async (tx) => {
        const job =
          await tx.orm.public.HardwareJob.first({
            id:
              jobId,
            status:
              'ERROR',
          });

        if (!job) {
          throw new BadRequestException(
            'Only jobs in ERROR status can be retried',
          );
        }

        if (
          job.retryCount >
          maxRetries
        ) {
          throw new BadRequestException(
            'Maximum hardware retry count exceeded',
          );
        }

        const pickMovement =
          await tx.orm.public.InventoryMovement.first({
            orderId:
              job.orderId,
            type:
              'PICK',
          });

        if (pickMovement) {
          throw new BadRequestException(
            'This job already consumed inventory and requires manual recovery',
          );
        }

        const order =
          await tx.orm.public.Order.first({
            id:
              job.orderId,
          });

        if (!order) {
          throw new NotFoundException(
            'Order not found',
          );
        }

        const updatedJob =
          await tx.orm.public.HardwareJob
            .where({
              id:
                job.id,
              status:
                'ERROR',
            })
            .update({
              status:
                'WAITING',
              errorCode:
                null,
              errorMessage:
                null,
              startedAt:
                null,
              completedAt:
                null,
            });

        if (!updatedJob) {
          throw new BadRequestException(
            'Hardware job changed concurrently',
          );
        }

        const updatedOrder =
          await tx.orm.public.Order
            .where({
              id:
                order.id,
            })
            .update({
              status:
                'QUEUED',
            });

        await tx.orm.public.HardwareJobEvent.create({
          jobId:
            job.id,
          status:
            'WAITING',
          message:
            'Hardware retry queued.',
        });

        return {
          job:
            updatedJob,
          order:
            updatedOrder,
        };
      });

    this.emitStatuses(
      result.job,
      result.order,
    );

    return {
      id:
        result.job.id,
      status:
        result.job.status,
      retryCount:
        result.job.retryCount,
    };
  }

  /**
   * Atomically converts one reserved perfume unit into a physical inventory pick.
   */
  private async consumeReservedPerfume(
    tx: DbTransaction,
    job: {
      id: string;
      targetBinId: string;
    },
    order: {
      id: string;
      orderNumber: string;
      selectedPerfumeId: string;
    },
  ) {
    const existingPick =
      await tx.orm.public.InventoryMovement.first({
        orderId:
          order.id,
        type:
          'PICK',
      });

    if (existingPick) {
      return;
    }

    const plan =
      this.prisma.db.raw.sql`
        UPDATE "bin"
        SET
          "quantity" = "quantity" - 1,
          "reservedQuantity" = "reservedQuantity" - 1,
          "updatedAt" = NOW()
        WHERE
          "id" = CAST(${job.targetBinId} AS uuid)
          AND "perfumeId" = CAST(${order.selectedPerfumeId} AS uuid)
          AND "quantity" > 0
          AND "reservedQuantity" > 0
      `.affectedCount().build();

    const {
      affectedRows,
    } =
      await tx.execute(
        plan,
      );

    if (
      affectedRows !== 1
    ) {
      throw new BadRequestException(
        'Reserved perfume could not be consumed from inventory',
      );
    }

    await tx.orm.public.InventoryMovement.create({
      binId:
        job.targetBinId,
      perfumeId:
        order.selectedPerfumeId,
      orderId:
        order.id,
      type:
        'PICK',
      stockDelta:
        -1,
      reservedDelta:
        -1,
      note:
        `Picked for ${order.orderNumber}`,
    });
  }

  /**
   * Emits current hardware and order statuses through the realtime gateway.
   */
  private emitStatuses(
    job: any,
    order: any,
  ) {
    const orderPayload = {
      orderId:
        order.id,
      orderNumber:
        order.orderNumber,
      status:
        order.status,
      hardwareStatus:
        job.status,
    };

    this.realtime.emitOrderStatus(
      order.id,
      order.userId,
      orderPayload,
    );

    this.realtime.emitHardwareStatus({
      jobId:
        job.id,
      orderId:
        order.id,
      status:
        job.status,
      retryCount:
        job.retryCount,
      errorCode:
        job.errorCode,
      errorMessage:
        job.errorMessage,
    });
  }

  /**
   * Returns the configured maximum number of hardware retries.
   */
  private maxRetries() {
    const configured =
      Number(
        this.config.get<string>(
          'HARDWARE_MAX_RETRIES',
          '3',
        ),
      );

    return (
      Number.isFinite(
        configured,
      ) &&
      configured >= 0
    )
      ? Math.floor(
          configured,
        )
      : 3;
  }
}
