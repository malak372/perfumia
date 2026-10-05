/**
 * @file admin-orders.service.ts
 * @description
 * Provides administrative order management logic
 * for the PERFUMIA system.
 *
 * Handles order retrieval, related data aggregation,
 * customer type filtering, and controlled order
 * status transitions.
 *
 * @author Eman
 */

import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import {
    PrismaService,
} from '../../prisma/prisma.service.js';

import {
    AdminOrdersQueryDto,
} from './dto/admin-orders-query.dto.js';

import {
    UpdateAdminOrderStatusDto,
} from './dto/update-admin-order-status.dto.js';

type OrderStatus =
    | 'CREATED'
    | 'PENDING_PAYMENT'
    | 'PAID'
    | 'QUEUED'
    | 'PROCESSING'
    | 'COMPLETED'
    | 'FAILED'
    | 'CANCELLED';

@Injectable()
export class AdminOrdersService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    /**
     * Retrieves orders with administrative filters.
     */
    async findAll(
        query: AdminOrdersQueryDto,
    ) {
        const [
            orders,
            users,
            perfumes,
        ] =
            await Promise.all([
                this.prisma.db.orm.public.Order.all(),

                this.prisma.db.orm.public.User.all(),

                this.prisma.db.orm.public.Perfume.all(),
            ]);

        const userMap =
            new Map(
                users.map(
                    (user) => [
                        user.id,
                        user,
                    ],
                ),
            );

        const perfumeMap =
            new Map(
                perfumes.map(
                    (perfume) => [
                        perfume.id,
                        perfume,
                    ],
                ),
            );

        let results =
            orders.map(
                (order) => ({
                    ...order,

                    user:
                        order.userId
                            ? this.sanitizeUser(
                                userMap.get(
                                    order.userId,
                                ) ?? null,
                            )
                            : null,

                    selectedPerfume:
                        perfumeMap.get(
                            order.selectedPerfumeId,
                        ) ?? null,

                    customerType:
                        order.userId
                            ? 'registered'
                            : 'guest',
                }),
            );

        if (query.status) {
            results =
                results.filter(
                    (order) =>
                        order.status ===
                        query.status,
                );
        }

        if (query.source) {
            results =
                results.filter(
                    (order) =>
                        order.source ===
                        query.source,
                );
        }

        if (
            query.customerType ===
            'registered'
        ) {
            results =
                results.filter(
                    (order) =>
                        order.userId !==
                        null,
                );
        }

        if (
            query.customerType ===
            'guest'
        ) {
            results =
                results.filter(
                    (order) =>
                        order.userId ===
                        null,
                );
        }

        if (query.userId) {
            results =
                results.filter(
                    (order) =>
                        order.userId ===
                        query.userId,
                );
        }

        if (query.perfumeId) {
            results =
                results.filter(
                    (order) =>
                        order.selectedPerfumeId ===
                        query.perfumeId,
                );
        }

        if (query.search) {
            const search =
                query.search
                    .trim()
                    .toLowerCase();

            if (search) {
                results =
                    results.filter(
                        (order) => {
                            const user =
                                order.user;

                            const perfume =
                                order.selectedPerfume;

                            return (
                                order.orderNumber
                                    .toLowerCase()
                                    .includes(
                                        search,
                                    ) ||

                                order.contactEmail
                                    ?.toLowerCase()
                                    .includes(
                                        search,
                                    ) ===
                                true ||

                                order.contactPhone
                                    ?.toLowerCase()
                                    .includes(
                                        search,
                                    ) ===
                                true ||

                                user?.name
                                    ?.toLowerCase()
                                    .includes(
                                        search,
                                    ) ===
                                true ||

                                user?.email
                                    ?.toLowerCase()
                                    .includes(
                                        search,
                                    ) ===
                                true ||

                                perfume?.name
                                    .toLowerCase()
                                    .includes(
                                        search,
                                    ) ===
                                true ||

                                perfume?.brand
                                    .toLowerCase()
                                    .includes(
                                        search,
                                    ) ===
                                true ||

                                perfume?.sku
                                    .toLowerCase()
                                    .includes(
                                        search,
                                    ) ===
                                true
                            );
                        },
                    );
            }
        }

        results.sort(
            (a, b) =>
                this.toTimestamp(
                    b.createdAt,
                ) -
                this.toTimestamp(
                    a.createdAt,
                ),
        );

        return this.paginate(
            results,
            query.page,
            query.limit,
        );
    }

    /**
     * Retrieves complete order information.
     */
    async findOne(
        id: string,
    ) {
        const order =
            await this.ensureExists(
                id,
            );

        const [
            user,
            preference,
            perfume,
            giftMessage,
            hardwareJob,
            payments,
            notifications,
            supportTickets,
            inventoryMovements,
        ] =
            await Promise.all([
                order.userId
                    ? this.prisma.db.orm.public.User.first({
                        id:
                            order.userId,
                    })
                    : Promise.resolve(
                        null,
                    ),

                this.prisma.db.orm.public.GiftPreference.first({
                    id:
                        order.preferenceId,
                }),

                this.prisma.db.orm.public.Perfume.first({
                    id:
                        order.selectedPerfumeId,
                }),

                this.prisma.db.orm.public.GiftMessage.first({
                    orderId:
                        order.id,
                }),

                this.prisma.db.orm.public.HardwareJob.first({
                    orderId:
                        order.id,
                }),

                this.prisma.db.orm.public.Payment
                    .where({
                        orderId:
                            order.id,
                    })
                    .all(),

                this.prisma.db.orm.public.Notification
                    .where({
                        orderId:
                            order.id,
                    })
                    .all(),

                this.prisma.db.orm.public.SupportTicket
                    .where({
                        orderId:
                            order.id,
                    })
                    .all(),

                this.prisma.db.orm.public.InventoryMovement
                    .where({
                        orderId:
                            order.id,
                    })
                    .all(),
            ]);

        let recommendationRuns:
            unknown[] = [];

        if (preference) {
            recommendationRuns =
                await this.prisma.db.orm.public.RecommendationRun
                    .where({
                        preferenceId:
                            preference.id,
                    })
                    .all();
        }

        const recommendationDetails =
            await Promise.all(
                recommendationRuns.map(
                    async (
                        run: any,
                    ) => {
                        const [
                            model,
                            items,
                        ] =
                            await Promise.all([
                                run.aiModelId
                                    ? this.prisma.db.orm.public.AiModel.first({
                                        id:
                                            run.aiModelId,
                                    })
                                    : Promise.resolve(
                                        null,
                                    ),

                                this.prisma.db.orm.public.RecommendationItem
                                    .where({
                                        runId:
                                            run.id,
                                    })
                                    .all(),
                            ]);

                        return {
                            ...run,
                            aiModel:
                                model,
                            items,
                        };
                    },
                ),
            );

        return {
            success: true,

            order,

            customer: {
                type:
                    order.userId
                        ? 'registered'
                        : 'guest',

                user:
                    this.sanitizeUser(
                        user,
                    ),

                contactEmail:
                    order.contactEmail,

                contactPhone:
                    order.contactPhone,
            },

            preference,

            selectedPerfume:
                perfume,

            giftMessage,

            recommendations:
                recommendationDetails,

            payments,

            hardwareJob,

            inventoryMovements,

            notifications,

            supportTickets,
        };
    }

    /**
     * Performs a controlled status transition.
     */
    async updateStatus(
        id: string,
        dto: UpdateAdminOrderStatusDto,
    ) {
        const order =
            await this.ensureExists(
                id,
            );

        const currentStatus =
            order.status as
            OrderStatus;

        const nextStatus =
            dto.status;

        if (
            currentStatus ===
            nextStatus
        ) {
            throw new BadRequestException(
                `Order is already in ${nextStatus} status`,
            );
        }

        this.validateStatusTransition(
            currentStatus,
            nextStatus,
        );

        await this.validateTransitionRequirements(
            order.id,
            nextStatus,
        );

        const updated =
            await this.prisma.db.orm.public.Order
                .where({
                    id,
                })
                .update({
                    status:
                        nextStatus,
                });

        if (!updated) {
            throw new NotFoundException(
                'Order not found',
            );
        }

        return {
            success: true,

            previousStatus:
                currentStatus,

            order:
                updated,
        };
    }

    /**
     * Validates allowed order status transitions.
     */
    private validateStatusTransition(
        currentStatus: OrderStatus,
        nextStatus: OrderStatus,
    ) {
        const transitions:
            Record<
                OrderStatus,
                OrderStatus[]
            > = {
            CREATED: [
                'PENDING_PAYMENT',
                'CANCELLED',
            ],

            PENDING_PAYMENT: [
                'PAID',
                'CANCELLED',
            ],

            PAID: [
                'QUEUED',
                'CANCELLED',
            ],

            QUEUED: [
                'PROCESSING',
                'FAILED',
                'CANCELLED',
            ],

            PROCESSING: [
                'COMPLETED',
                'FAILED',
            ],

            COMPLETED: [],

            FAILED: [
                'QUEUED',
                'CANCELLED',
            ],

            CANCELLED: [],
        };

        const allowed =
            transitions[
            currentStatus
            ];

        if (
            !allowed.includes(
                nextStatus,
            )
        ) {
            throw new ConflictException(
                `Order status cannot transition from ${currentStatus} to ${nextStatus}`,
            );
        }
    }

    /**
     * Validates database requirements before
     * sensitive order transitions.
     */
    private async validateTransitionRequirements(
        orderId: string,
        nextStatus: OrderStatus,
    ) {
        if (
            nextStatus ===
            'PAID'
        ) {
            const payments =
                await this.prisma.db.orm.public.Payment
                    .where({
                        orderId,
                    })
                    .all();

            const hasPaidPayment =
                payments.some(
                    (payment) =>
                        payment.status ===
                        'PAID',
                );

            if (!hasPaidPayment) {
                throw new ConflictException(
                    'Order cannot be marked as PAID without a successful payment',
                );
            }
        }

        if (
            nextStatus ===
            'PROCESSING'
        ) {
            const hardwareJob =
                await this.prisma.db.orm.public.HardwareJob.first({
                    orderId,
                });

            if (!hardwareJob) {
                throw new ConflictException(
                    'Order cannot enter PROCESSING without a hardware job',
                );
            }

            if (
                hardwareJob.status ===
                'ERROR' ||
                hardwareJob.status ===
                'CANCELLED'
            ) {
                throw new ConflictException(
                    'Order cannot enter PROCESSING while its hardware job is in an error or cancelled state',
                );
            }
        }

        if (
            nextStatus ===
            'COMPLETED'
        ) {
            const hardwareJob =
                await this.prisma.db.orm.public.HardwareJob.first({
                    orderId,
                });

            if (!hardwareJob) {
                throw new ConflictException(
                    'Order cannot be completed without a hardware job',
                );
            }

            if (
                hardwareJob.status !==
                'DONE'
            ) {
                throw new ConflictException(
                    'Order cannot be completed before the hardware job is done',
                );
            }
        }
    }

    /**
     * Ensures that an order exists.
     */
    private async ensureExists(
        id: string,
    ) {
        const order =
            await this.prisma.db.orm.public.Order.first({
                id,
            });

        if (!order) {
            throw new NotFoundException(
                'Order not found',
            );
        }

        return order;
    }

    /**
     * Removes sensitive account information
     * before returning user data.
     */
    private sanitizeUser(
        user: any,
    ) {
        if (!user) {
            return null;
        }

        const {
            failedLoginAttempts,
            lockLevel,
            lockedUntil,
            lastFailedLoginAt,
            ...safeUser
        } = user;

        return safeUser;
    }

    /**
     * Converts date-like ORM values into
     * timestamps for sorting.
     */
    private toTimestamp(
        value: unknown,
    ) {
        const timestamp =
            new Date(
                String(
                    value,
                ),
            ).getTime();

        return Number.isNaN(
            timestamp,
        )
            ? 0
            : timestamp;
    }

    /**
     * Creates a paginated order response.
     */
    private paginate<T>(
        records: T[],
        requestedPage: number,
        limit: number,
    ) {
        const total =
            records.length;

        const totalPages =
            total === 0
                ? 0
                : Math.ceil(
                    total /
                    limit,
                );

        const page =
            totalPages === 0
                ? 1
                : Math.min(
                    requestedPage,
                    totalPages,
                );

        const start =
            (page - 1) *
            limit;

        return {
            success: true,

            pagination: {
                page,
                limit,
                total,
                totalPages,

                hasNextPage:
                    page <
                    totalPages,

                hasPreviousPage:
                    page >
                    1,
            },

            orders:
                records.slice(
                    start,
                    start +
                    limit,
                ),
        };
    }
}