var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Temporal } from 'temporal-polyfill';
import { BadRequestException, Injectable, NotFoundException, } from '@nestjs/common';
import { ConfigService, } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RealtimeGateway } from '../../realtime/realtime.gateway.js';
import { NotificationsService } from '../../user/notifications/notifications.service.js';
import { PersonalizationService } from '../../user/personalization/personalization.service.js';
const NEXT_STATUS = {
    PICKING: 'PLACING',
    PLACING: 'CLOSING',
    CLOSING: 'CONVEYING',
    CONVEYING: 'QR_SCANNING',
    WAXING: 'DONE',
};
let HardwareService = class HardwareService {
    prisma;
    config;
    notifications;
    realtime;
    personalization;
    constructor(prisma, config, notifications, realtime, personalization) {
        this.prisma = prisma;
        this.config = config;
        this.notifications = notifications;
        this.realtime = realtime;
        this.personalization = personalization;
    }
    async claimNextJob() {
        const candidates = await this.prisma.db.orm.public.HardwareJob
            .where({
            status: 'WAITING',
        })
            .orderBy((job) => job.createdAt.asc())
            .limit(20)
            .all();
        for (const candidate of candidates) {
            const claimed = await this.prisma.db.transaction(async (tx) => {
                const job = await tx.orm.public.HardwareJob.first({
                    id: candidate.id,
                    status: 'WAITING',
                });
                if (!job) {
                    return null;
                }
                const order = await tx.orm.public.Order.first({
                    id: job.orderId,
                    status: 'QUEUED',
                });
                if (!order) {
                    return null;
                }
                const giftMessage = await tx.orm.public.GiftMessage.first({
                    orderId: order.id,
                });
                if (!giftMessage) {
                    return null;
                }
                if (giftMessage.type ===
                    'VOICE' &&
                    !giftMessage.audioStoragePath) {
                    return null;
                }
                const updatedJob = await tx.orm.public.HardwareJob
                    .where({
                    id: job.id,
                    status: 'WAITING',
                })
                    .update({
                    status: 'PICKING',
                    startedAt: job.startedAt ??
                        Temporal.Now.instant(),
                    errorCode: null,
                    errorMessage: null,
                });
                if (!updatedJob) {
                    return null;
                }
                const updatedOrder = await tx.orm.public.Order
                    .where({
                    id: order.id,
                    status: 'QUEUED',
                })
                    .update({
                    status: 'PROCESSING',
                });
                if (!updatedOrder) {
                    throw new BadRequestException('Order is no longer queued');
                }
                await tx.orm.public.HardwareJobEvent.create({
                    jobId: updatedJob.id,
                    status: 'PICKING',
                    message: 'Hardware job claimed. Gantry retrieval started.',
                });
                const notification = order.userId
                    ? await this.notifications.createInTransaction(tx, {
                        userId: order.userId,
                        orderId: order.id,
                        type: 'ORDER',
                        title: 'Order processing started',
                        message: `Order ${order.orderNumber} is now being prepared.`,
                        dedupeKey: `order-processing:${order.id}`,
                    })
                    : null;
                return {
                    job: updatedJob,
                    order: updatedOrder,
                    notification,
                };
            });
            if (!claimed) {
                continue;
            }
            this.notifications.emit(claimed.notification);
            this.emitStatuses(claimed.job, claimed.order);
            return this.getJobPayload(claimed.job.id);
        }
        return {
            job: null,
        };
    }
    async getJobPayload(jobId) {
        const job = await this.prisma.db.orm.public.HardwareJob
            .include('targetBin')
            .where({
            id: jobId,
        })
            .first();
        if (!job) {
            throw new NotFoundException('Hardware job not found');
        }
        const order = await this.prisma.db.orm.public.Order
            .include('selectedPerfume')
            .include('giftMessage')
            .where({
            id: job.orderId,
        })
            .first();
        if (!order) {
            throw new NotFoundException('Order not found');
        }
        if (!order.giftMessage) {
            throw new BadRequestException('Gift personalization is missing');
        }
        if (order.giftMessage.type ===
            'VOICE' &&
            !order.giftMessage.audioStoragePath) {
            throw new BadRequestException('Voice personalization is not ready');
        }
        return {
            job: {
                id: job.id,
                status: job.status,
                retryCount: job.retryCount,
                startedAt: job.startedAt,
                targetLocation: {
                    id: job.targetBin.id,
                    code: job.targetBin.code,
                    row: job.targetBin.row,
                    column: job.targetBin.column,
                },
            },
            order: {
                id: order.id,
                orderNumber: order.orderNumber,
                status: order.status,
                perfume: {
                    id: order.selectedPerfume.id,
                    sku: order.selectedPerfume.sku,
                    name: order.selectedPerfume.name,
                    brand: order.selectedPerfume.brand,
                },
            },
            personalization: {
                type: order.giftMessage.type,
                textReady: order.giftMessage.type !==
                    'TEXT' ||
                    Boolean(order.giftMessage.messageText),
                voiceReady: order.giftMessage.type !==
                    'VOICE' ||
                    Boolean(order.giftMessage.audioStoragePath),
                requiresPreprintedBoxQrScan: true,
                qrAssociated: Boolean(order.giftMessage.qrToken),
            },
        };
    }
    async updateStatus(jobId, dto) {
        const result = await this.prisma.db.transaction(async (tx) => {
            const job = await tx.orm.public.HardwareJob.first({
                id: jobId,
            });
            if (!job) {
                throw new NotFoundException('Hardware job not found');
            }
            const currentStatus = job.status;
            const requestedStatus = dto.status;
            if (currentStatus ===
                requestedStatus) {
                const order = await tx.orm.public.Order.first({
                    id: job.orderId,
                });
                return {
                    job,
                    order,
                    notification: null,
                    idempotent: true,
                };
            }
            const expected = NEXT_STATUS[currentStatus];
            if (expected !==
                requestedStatus) {
                throw new BadRequestException(`Invalid hardware transition: ${currentStatus} -> ${requestedStatus}`);
            }
            const order = await tx.orm.public.Order.first({
                id: job.orderId,
            });
            if (!order) {
                throw new NotFoundException('Order not found');
            }
            if (currentStatus ===
                'PICKING' &&
                requestedStatus ===
                    'PLACING') {
                await this.consumeReservedPerfume(tx, job, order);
            }
            if (requestedStatus ===
                'DONE') {
                const gift = await tx.orm.public.GiftMessage.first({
                    orderId: order.id,
                });
                if (!gift?.qrToken ||
                    !gift.qrAssociatedAt) {
                    throw new BadRequestException('Order cannot finish before the pre-printed box QR is associated');
                }
            }
            const updatedJob = await tx.orm.public.HardwareJob
                .where({
                id: job.id,
                status: currentStatus,
            })
                .update({
                status: requestedStatus,
                completedAt: requestedStatus ===
                    'DONE'
                    ? Temporal.Now.instant()
                    : job.completedAt,
            });
            if (!updatedJob) {
                throw new BadRequestException('Hardware job changed concurrently. Retry with the latest status.');
            }
            const orderStatus = requestedStatus ===
                'DONE'
                ? 'COMPLETED'
                : 'PROCESSING';
            const updatedOrder = await tx.orm.public.Order
                .where({
                id: order.id,
            })
                .update({
                status: orderStatus,
            });
            if (!updatedOrder) {
                throw new BadRequestException('Order changed concurrently');
            }
            await tx.orm.public.HardwareJobEvent.create({
                jobId: job.id,
                status: requestedStatus,
                message: dto.message ?? null,
                details: dto.details ??
                    null,
            });
            const notification = requestedStatus ===
                'DONE' &&
                order.userId
                ? await this.notifications.createInTransaction(tx, {
                    userId: order.userId,
                    orderId: order.id,
                    type: 'ORDER',
                    title: 'Gift ready',
                    message: `Order ${order.orderNumber} has completed preparation.`,
                    dedupeKey: `order-completed:${order.id}`,
                })
                : null;
            return {
                job: updatedJob,
                order: updatedOrder,
                notification,
                idempotent: false,
            };
        });
        this.notifications.emit(result.notification);
        if (result.order) {
            this.emitStatuses(result.job, result.order);
        }
        return {
            id: result.job.id,
            status: result.job.status,
            orderStatus: result.order?.status ??
                null,
            idempotent: result.idempotent,
        };
    }
    async associateBoxQr(jobId, dto) {
        const result = await this.prisma.db.transaction(async (tx) => {
            const job = await tx.orm.public.HardwareJob.first({
                id: jobId,
            });
            if (!job) {
                throw new NotFoundException('Hardware job not found');
            }
            if (![
                'QR_SCANNING',
                'WAXING',
            ].includes(job.status)) {
                throw new BadRequestException('Box QR can only be associated during QR_SCANNING');
            }
            const order = await tx.orm.public.Order.first({
                id: job.orderId,
            });
            if (!order) {
                throw new NotFoundException('Order not found');
            }
            const association = await this.personalization.associateScannedQrInTransaction(tx, {
                orderId: order.id,
                qrValue: dto.qrValue,
            });
            if (job.status ===
                'WAXING') {
                return {
                    job,
                    order,
                    association,
                    idempotent: true,
                };
            }
            const updatedJob = await tx.orm.public.HardwareJob
                .where({
                id: job.id,
                status: 'QR_SCANNING',
            })
                .update({
                status: 'WAXING',
            });
            if (!updatedJob) {
                throw new BadRequestException('Hardware job changed concurrently');
            }
            await tx.orm.public.HardwareJobEvent.create({
                jobId: job.id,
                status: 'WAXING',
                message: 'Pre-printed box QR scanned and associated. Wax sealing may begin.',
                details: {
                    qrToken: association.qrToken,
                    qrUrl: association.qrUrl,
                },
            });
            return {
                job: updatedJob,
                order,
                association,
                idempotent: false,
            };
        });
        this.emitStatuses(result.job, result.order);
        return {
            id: result.job.id,
            status: result.job.status,
            orderStatus: result.order.status,
            qrAssociated: true,
            qrUrl: result.association.qrUrl,
            idempotent: result.idempotent ||
                result.association.idempotent,
        };
    }
    async reportError(jobId, dto) {
        const result = await this.prisma.db.transaction(async (tx) => {
            const job = await tx.orm.public.HardwareJob.first({
                id: jobId,
            });
            if (!job) {
                throw new NotFoundException('Hardware job not found');
            }
            if ([
                'DONE',
                'CANCELLED',
            ].includes(job.status)) {
                throw new BadRequestException('A finished hardware job cannot be marked as error');
            }
            const order = await tx.orm.public.Order.first({
                id: job.orderId,
            });
            if (!order) {
                throw new NotFoundException('Order not found');
            }
            if (job.status ===
                'ERROR') {
                return {
                    job,
                    order,
                    notification: null,
                    idempotent: true,
                };
            }
            const retryCount = job.retryCount + 1;
            const updatedJob = await tx.orm.public.HardwareJob
                .where({
                id: job.id,
            })
                .update({
                status: 'ERROR',
                retryCount,
                errorCode: dto.errorCode,
                errorMessage: dto.errorMessage,
            });
            const updatedOrder = await tx.orm.public.Order
                .where({
                id: order.id,
            })
                .update({
                status: 'FAILED',
            });
            if (!updatedJob ||
                !updatedOrder) {
                throw new BadRequestException('Hardware job or order changed concurrently');
            }
            await tx.orm.public.HardwareJobEvent.create({
                jobId: job.id,
                status: 'ERROR',
                message: dto.errorMessage,
                details: {
                    errorCode: dto.errorCode,
                    ...(dto.details ?? {}),
                },
            });
            const notification = order.userId
                ? await this.notifications.createInTransaction(tx, {
                    userId: order.userId,
                    orderId: order.id,
                    type: 'ORDER',
                    title: 'Order processing issue',
                    message: `Order ${order.orderNumber} needs attention during preparation.`,
                    dedupeKey: `hardware-error:${job.id}:${retryCount}`,
                })
                : null;
            return {
                job: updatedJob,
                order: updatedOrder,
                notification,
                idempotent: false,
            };
        });
        this.notifications.emit(result.notification);
        this.emitStatuses(result.job, result.order);
        return {
            id: result.job.id,
            status: result.job.status,
            retryCount: result.job.retryCount,
            errorCode: result.job.errorCode,
            errorMessage: result.job.errorMessage,
            idempotent: result.idempotent,
        };
    }
    async retry(jobId) {
        const maxRetries = this.maxRetries();
        const result = await this.prisma.db.transaction(async (tx) => {
            const job = await tx.orm.public.HardwareJob.first({
                id: jobId,
                status: 'ERROR',
            });
            if (!job) {
                throw new BadRequestException('Only jobs in ERROR status can be retried');
            }
            if (job.retryCount >
                maxRetries) {
                throw new BadRequestException('Maximum hardware retry count exceeded');
            }
            const pickMovement = await tx.orm.public.InventoryMovement.first({
                orderId: job.orderId,
                type: 'PICK',
            });
            if (pickMovement) {
                throw new BadRequestException('This job already consumed inventory and requires manual recovery');
            }
            const order = await tx.orm.public.Order.first({
                id: job.orderId,
            });
            if (!order) {
                throw new NotFoundException('Order not found');
            }
            const updatedJob = await tx.orm.public.HardwareJob
                .where({
                id: job.id,
                status: 'ERROR',
            })
                .update({
                status: 'WAITING',
                errorCode: null,
                errorMessage: null,
                startedAt: null,
                completedAt: null,
            });
            if (!updatedJob) {
                throw new BadRequestException('Hardware job changed concurrently');
            }
            const updatedOrder = await tx.orm.public.Order
                .where({
                id: order.id,
            })
                .update({
                status: 'QUEUED',
            });
            if (!updatedOrder) {
                throw new BadRequestException('Order changed concurrently');
            }
            await tx.orm.public.HardwareJobEvent.create({
                jobId: job.id,
                status: 'WAITING',
                message: 'Hardware retry queued.',
            });
            return {
                job: updatedJob,
                order: updatedOrder,
            };
        });
        this.emitStatuses(result.job, result.order);
        return {
            id: result.job.id,
            status: result.job.status,
            retryCount: result.job.retryCount,
        };
    }
    async consumeReservedPerfume(tx, job, order) {
        const existingPick = await tx.orm.public.InventoryMovement.first({
            orderId: order.id,
            type: 'PICK',
        });
        if (existingPick) {
            return;
        }
        const plan = this.prisma.db.raw.sql `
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
        const { affectedRows, } = await tx.execute(plan);
        if (affectedRows !== 1) {
            throw new BadRequestException('Reserved perfume could not be consumed from inventory');
        }
        await tx.orm.public.InventoryMovement.create({
            binId: job.targetBinId,
            perfumeId: order.selectedPerfumeId,
            orderId: order.id,
            type: 'PICK',
            stockDelta: -1,
            reservedDelta: -1,
            note: `Picked for ${order.orderNumber}`,
        });
    }
    emitStatuses(job, order) {
        const orderPayload = {
            orderId: order.id,
            orderNumber: order.orderNumber,
            status: order.status,
            hardwareStatus: job.status,
        };
        this.realtime.emitOrderStatus(order.id, order.userId, orderPayload);
        this.realtime.emitHardwareStatus({
            jobId: job.id,
            orderId: order.id,
            status: job.status,
            retryCount: job.retryCount,
            errorCode: job.errorCode,
            errorMessage: job.errorMessage,
        });
    }
    maxRetries() {
        const configured = Number(this.config.get('HARDWARE_MAX_RETRIES', '3'));
        return (Number.isFinite(configured) &&
            configured >= 0)
            ? Math.floor(configured)
            : 3;
    }
};
HardwareService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        ConfigService,
        NotificationsService,
        RealtimeGateway,
        PersonalizationService])
], HardwareService);
export { HardwareService };
//# sourceMappingURL=hardware.service.js.map