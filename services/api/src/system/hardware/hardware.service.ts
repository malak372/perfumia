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
import { ScanBoxQrDto } from './dto/scan-box-qr.dto.js';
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
 * Supported hardware execution status values for the updated PERFUMIA flow.
 *
 * @author Malak
 */
type HardwareStatus =
  | 'WAITING'
  | 'PICKING'
  | 'PLACING'
  | 'CLOSING'
  | 'CONVEYING'
  | 'QR_SCANNING'
  | 'WAXING'
  | 'DONE'
  | 'ERROR'
  | 'CANCELLED';

/**
 * Normal hardware transitions.
 *
 * QR_SCANNING -> WAXING is intentionally NOT listed here. That transition is
 * performed only by associateBoxQr() after a valid pre-printed box QR has been
 * scanned and associated with the order.
 */
const NEXT_STATUS:
  Partial<Record<
    HardwareStatus,
    HardwareStatus
  >> = {
    PICKING:
      'PLACING',
    PLACING:
      'CLOSING',
    CLOSING:
      'CONVEYING',
    CONVEYING:
      'QR_SCANNING',
    WAXING:
      'DONE',
  };

/**
 * Coordinates the physical PERFUMIA preparation flow.
 *
 * Updated design:
 * - The 4x4 perfume rack uses predefined row/column locations.
 * - No ArUco/QR verification is required at the perfume bins.
 * - The gantry retrieves the reserved perfume from its predefined location.
 * - The box is closed and moved by conveyor.
 * - A camera scans the QR code already printed on the box.
 * - The backend associates that QR with the order's text/voice message.
 * - Only then can wax sealing begin.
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
   * Claims the oldest eligible waiting hardware job.
   *
   * VOICE orders are skipped until their audio file has been uploaded, so a
   * paid order cannot start physical preparation with missing personalization.
   */
  async claimNextJob() {
    // A single Arduino Mega runs one job at a time. A previous job must not
    // be bypassed by claiming another paid order after an agent restart.
    const active = await this.getActiveJob();
    if (active) {
      return {
        job: null,
        reason: 'HARDWARE_BUSY',
      };
    }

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

          // QUEUED normally comes from the signed Stripe webhook. Enforce the
          // payment invariant again at the hardware boundary for defense in depth.
          const paidPayment = await tx.orm.public.Payment.first({
            orderId: order.id,
            status: 'PAID',
          });
          if (!paidPayment) {
            return null;
          }

          const giftMessage =
            await tx.orm.public.GiftMessage.first({
              orderId:
                order.id,
            });

          if (!giftMessage) {
            return null;
          }

          if (
            giftMessage.type ===
              'VOICE' &&
            !giftMessage.audioStoragePath
          ) {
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
                  'PICKING',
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
              'PICKING',
            message:
              'Hardware job claimed by controller; awaiting hardware stage confirmation.',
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
   * Returns the one unfinished job already owned by the physical machine.
   * This read-only endpoint allows Raspberry Pi restarts without re-claiming
   * another customer's order. Hardware state is never advanced on recovery.
   */
  async getActiveJob() {
    const inProgress: HardwareStatus[] = [
      'PICKING', 'PLACING', 'CLOSING', 'CONVEYING', 'QR_SCANNING', 'WAXING',
    ];
    for (const status of inProgress) {
      const job = await this.prisma.db.orm.public.HardwareJob.first({ status });
      if (!job) {
        continue;
      }
      const order = await this.prisma.db.orm.public.Order.first({
        id: job.orderId,
        status: 'PROCESSING',
      });
      if (!order) {
        continue;
      }
      return this.getJobPayload(job.id);
    }
    return null;
  }

  /**
   * Builds the hardware execution payload using the predefined rack location.
   * No bin marker or printer payload is returned in the updated design.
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

    const order =
      await this.prisma.db.orm.public.Order
        .include('selectedPerfume')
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

    if (!order.giftMessage) {
      throw new BadRequestException(
        'Gift personalization is missing',
      );
    }

    if (
      order.giftMessage.type ===
        'VOICE' &&
      !order.giftMessage.audioStoragePath
    ) {
      throw new BadRequestException(
        'Voice personalization is not ready',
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
        targetLocation: {
          id:
            job.targetBin.id,
          code:
            job.targetBin.code,
          row:
            job.targetBin.row,
          column:
            job.targetBin.column,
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
      personalization: {
        type:
          order.giftMessage.type,
        textReady:
          order.giftMessage.type !==
            'TEXT' ||
          Boolean(
            order.giftMessage.messageText,
          ),
        voiceReady:
          order.giftMessage.type !==
            'VOICE' ||
          Boolean(
            order.giftMessage.audioStoragePath,
          ),
        requiresPreprintedBoxQrScan:
          true,
        qrAssociated:
          Boolean(
            order.giftMessage.qrToken,
          ),
      },
    };
  }

  /**
   * Applies a normal validated hardware state transition.
   *
   * The QR_SCANNING -> WAXING transition is handled exclusively by
   * associateBoxQr() so the wax step cannot begin before QR association.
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

        if (
          requestedStatus ===
          'DONE'
        ) {
          const gift =
            await tx.orm.public.GiftMessage.first({
              orderId:
                order.id,
            });

          if (
            !gift?.qrToken ||
            !gift.qrAssociatedAt
          ) {
            throw new BadRequestException(
              'Order cannot finish before the pre-printed box QR is associated',
            );
          }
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

        if (!updatedOrder) {
          throw new BadRequestException(
            'Order changed concurrently',
          );
        }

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

    if (result.order) {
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
   * Associates the QR already printed on the current physical box with the
   * order's gift message, then moves the job from QR_SCANNING to WAXING.
   */
  async associateBoxQr(
    jobId: string,
    dto: ScanBoxQrDto,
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
          ![
            'QR_SCANNING',
            'WAXING',
          ].includes(
            job.status,
          )
        ) {
          throw new BadRequestException(
            'Box QR can only be associated during QR_SCANNING',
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

        const association =
          await this.personalization.associateScannedQrInTransaction(
            tx,
            {
              orderId:
                order.id,
              qrValue:
                dto.qrValue,
            },
          );

        if (
          job.status ===
          'WAXING'
        ) {
          return {
            job,
            order,
            association,
            idempotent:
              true,
          };
        }

        const updatedJob =
          await tx.orm.public.HardwareJob
            .where({
              id:
                job.id,
              status:
                'QR_SCANNING',
            })
            .update({
              status:
                'WAXING',
            });

        if (!updatedJob) {
          throw new BadRequestException(
            'Hardware job changed concurrently',
          );
        }

        await tx.orm.public.HardwareJobEvent.create({
          jobId:
            job.id,
          status:
            'WAXING',
          message:
            'Pre-printed box QR scanned and associated. Wax sealing may begin.',
          details: {
            qrToken:
              association.qrToken,
            qrUrl:
              association.qrUrl,
          } as any,
        });

        return {
          job:
            updatedJob,
          order,
          association,
          idempotent:
            false,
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
      orderStatus:
        result.order.status,
      qrAssociated:
        true,
      qrUrl:
        result.association.qrUrl,
      idempotent:
        result.idempotent ||
        result.association.idempotent,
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

        if (
          !updatedJob ||
          !updatedOrder
        ) {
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
          idempotent:
            false,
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
      idempotent:
        result.idempotent,
    };
  }

  /**
   * Moves an eligible failed hardware job back into the execution queue.
   *
   * Automatic retry is blocked once the perfume has already been physically
   * consumed from inventory because recovery then requires manual intervention.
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

        if (!updatedOrder) {
          throw new BadRequestException(
            'Order changed concurrently',
          );
        }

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
