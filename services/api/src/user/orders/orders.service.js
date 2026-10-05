var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, ForbiddenException, Injectable, NotFoundException, } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
import { GuestAccessService } from '../guest/guest-access.service.js';
import { InventoryReservationService } from '../inventory/inventory-reservation.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PersonalizationService } from '../personalization/personalization.service.js';
function money(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
}
let OrdersService = class OrdersService {
    prisma;
    guestAccess;
    reservations;
    personalization;
    notifications;
    constructor(prisma, guestAccess, reservations, personalization, notifications) {
        this.prisma = prisma;
        this.guestAccess = guestAccess;
        this.reservations = reservations;
        this.personalization = personalization;
        this.notifications = notifications;
    }
    orderNumber() {
        return `PF-${Date.now()}-${randomBytes(3)
            .toString('hex')
            .toUpperCase()}`;
    }
    async create(user, dto, guestToken) {
        const preference = await this.prisma.db.orm.public.GiftPreference.first({
            id: dto.preferenceId,
        });
        if (!preference) {
            throw new NotFoundException('Gift preference not found');
        }
        if (preference.userId) {
            if (!user || preference.userId !== user.id) {
                throw new ForbiddenException('Preference does not belong to this user');
            }
        }
        else {
            await this.guestAccess.assertPreferenceToken(dto.preferenceId, guestToken);
        }
        const contactEmail = user?.email ??
            dto.contactEmail?.trim().toLowerCase() ??
            null;
        if (!user && !contactEmail) {
            throw new BadRequestException('contactEmail is required for guest orders');
        }
        return this.prisma.db.transaction(async (tx) => {
            const currentPreference = await tx.orm.public.GiftPreference.first({
                id: dto.preferenceId,
            });
            if (!currentPreference) {
                throw new NotFoundException('Gift preference not found');
            }
            if (currentPreference.userId &&
                currentPreference.userId !== user?.id) {
                throw new ForbiddenException('Preference does not belong to this user');
            }
            const existingOrder = await tx.orm.public.Order.first({
                preferenceId: dto.preferenceId,
            });
            if (existingOrder) {
                throw new BadRequestException('This preference already has an order');
            }
            const run = await tx.orm.public.RecommendationRun.first({
                id: dto.recommendationRunId,
                preferenceId: dto.preferenceId,
            });
            if (!run) {
                throw new BadRequestException('Recommendation run does not match preference');
            }
            const recommended = await tx.orm.public.RecommendationItem.first({
                runId: dto.recommendationRunId,
                perfumeId: dto.selectedPerfumeId,
            });
            if (!recommended) {
                throw new BadRequestException('Selected perfume was not in this recommendation');
            }
            const perfume = await tx.orm.public.Perfume.first({
                id: dto.selectedPerfumeId,
                active: true,
            });
            if (!perfume) {
                throw new NotFoundException('Perfume not found');
            }
            if (user &&
                !currentPreference.userId) {
                await tx.orm.public.GiftPreference
                    .where({
                    id: currentPreference.id,
                    userId: null,
                })
                    .update({
                    userId: user.id,
                    guestTokenHash: null,
                    guestTokenExpiresAt: null,
                });
            }
            const order = await tx.orm.public.Order.create({
                orderNumber: this.orderNumber(),
                userId: user?.id ?? null,
                source: dto.source,
                contactEmail,
                contactPhone: dto.contactPhone ?? null,
                preferenceId: dto.preferenceId,
                selectedPerfumeId: perfume.id,
                unitPrice: perfume.price,
                status: 'PENDING_PAYMENT',
            });
            const targetBin = await this.reservations.reserveInTransaction(tx, perfume.id, order.id, order.orderNumber);
            await tx.orm.public.HardwareJob.create({
                orderId: order.id,
                targetBinId: targetBin.id,
                status: 'WAITING',
            });
            const giftMessage = await this.personalization.createForOrderInTransaction(tx, {
                orderId: order.id,
                type: dto.giftMessageType ?? 'NONE',
                messageText: dto.messageText ?? null,
            });
            if (!giftMessage) {
                throw new BadRequestException('Gift personalization could not be created');
            }
            return {
                ...order,
                unitPrice: money(order.unitPrice),
                trackingPath: `/track/${order.trackingToken}`,
                targetBinCode: targetBin.code,
                giftMessage: {
                    type: giftMessage.type,
                    messageText: giftMessage.messageText,
                    voiceReady: Boolean(giftMessage.audioStoragePath),
                    qrAssociated: Boolean(giftMessage.qrToken),
                    qrUrl: giftMessage.qrUrl,
                    qrAssociatedAt: giftMessage.qrAssociatedAt,
                },
            };
        });
    }
    async list(userId) {
        const orders = await this.prisma.db.orm.public.Order
            .include('selectedPerfume')
            .include('preference')
            .include('hardwareJob')
            .include('payments')
            .include('giftMessage')
            .include('invoice')
            .where({ userId })
            .orderBy((order) => order.createdAt.desc())
            .all();
        return orders.map((order) => this.formatDetails(order));
    }
    async get(userId, orderId) {
        const order = await this.prisma.db.orm.public.Order
            .include('selectedPerfume')
            .include('preference')
            .include('hardwareJob')
            .include('payments')
            .include('giftMessage')
            .include('invoice')
            .where({
            id: orderId,
            userId,
        })
            .first();
        if (!order) {
            throw new NotFoundException('Order not found');
        }
        return this.formatDetails(order);
    }
    async track(token) {
        const order = await this.prisma.db.orm.public.Order
            .include('selectedPerfume')
            .include('preference')
            .include('hardwareJob')
            .include('giftMessage')
            .where({ trackingToken: token })
            .first();
        if (!order) {
            throw new NotFoundException('Order not found');
        }
        return this.formatDetails(order, true);
    }
    async cancel(userId, orderId) {
        const order = await this.prisma.db.orm.public.Order.first({
            id: orderId,
            userId,
        });
        if (!order) {
            throw new NotFoundException('Order not found');
        }
        if (![
            'CREATED',
            'PENDING_PAYMENT',
        ].includes(order.status)) {
            throw new BadRequestException('This order can no longer be cancelled');
        }
        const paymentsCancelled = await this.reservations.cancelOpenPaymentsForOrder(order.id);
        if (!paymentsCancelled) {
            throw new BadRequestException('Payment is already being finalized. Please refresh the order status.');
        }
        const result = await this.prisma.db.transaction(async (tx) => {
            const cancelled = await tx.orm.public.Order
                .where({
                id: orderId,
                userId,
            })
                .where((row) => row.status.in([
                'CREATED',
                'PENDING_PAYMENT',
            ]))
                .update({
                status: 'CANCELLED',
            });
            if (!cancelled) {
                throw new BadRequestException('This order can no longer be cancelled');
            }
            await this.reservations.releaseInTransaction(tx, cancelled, `Released after cancellation of ${cancelled.orderNumber}`);
            await tx.orm.public.Payment
                .where({ orderId })
                .where((payment) => payment.status.in([
                'PENDING',
                'PROCESSING',
            ]))
                .updateAndCount({
                status: 'CANCELLED',
            });
            const hardwareJob = await tx.orm.public.HardwareJob.first({
                orderId,
                status: 'WAITING',
            });
            if (hardwareJob) {
                await tx.orm.public.HardwareJob
                    .where({
                    id: hardwareJob.id,
                    status: 'WAITING',
                })
                    .update({
                    status: 'CANCELLED',
                });
                await tx.orm.public.HardwareJobEvent.create({
                    jobId: hardwareJob.id,
                    status: 'CANCELLED',
                    message: 'Hardware job cancelled with the order.',
                });
            }
            const notification = await this.notifications.createInTransaction(tx, {
                userId,
                orderId: cancelled.id,
                type: 'ORDER',
                title: 'Order cancelled',
                message: `Order ${cancelled.orderNumber} was cancelled.`,
            });
            return {
                cancelled,
                notification,
            };
        });
        this.notifications.emit(result.notification);
        return result.cancelled;
    }
    formatDetails(order, publicTracking = false) {
        return {
            id: order.id,
            orderNumber: order.orderNumber,
            source: order.source,
            status: order.status,
            unitPrice: money(order.unitPrice),
            createdAt: order.createdAt,
            updatedAt: order.updatedAt,
            perfume: order.selectedPerfume ?? null,
            recipientName: order.preference?.recipientName ?? null,
            hardware: order.hardwareJob
                ? {
                    status: order.hardwareJob.status,
                    errorCode: order.hardwareJob.errorCode,
                    errorMessage: order.hardwareJob.errorMessage,
                }
                : null,
            giftMessage: order.giftMessage
                ? {
                    type: order.giftMessage.type,
                    messageText: order.giftMessage.messageText,
                    voiceReady: Boolean(order.giftMessage.audioStoragePath),
                    qrAssociated: Boolean(order.giftMessage.qrToken),
                    qrUrl: order.giftMessage.qrUrl,
                    qrAssociatedAt: order.giftMessage.qrAssociatedAt,
                }
                : null,
            ...(publicTracking
                ? {}
                : {
                    payments: (order.payments ?? []).map((payment) => ({
                        ...payment,
                        amount: money(payment.amount),
                    })),
                    invoice: order.invoice
                        ? {
                            ...order.invoice,
                            subtotal: money(order.invoice.subtotal),
                            total: money(order.invoice.total),
                        }
                        : null,
                }),
        };
    }
};
OrdersService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        GuestAccessService,
        InventoryReservationService,
        PersonalizationService,
        NotificationsService])
], OrdersService);
export { OrdersService };
//# sourceMappingURL=orders.service.js.map