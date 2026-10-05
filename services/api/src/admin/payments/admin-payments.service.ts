/**
 * @file admin-payments.service.ts
 * @description
 * Provides administrative payment monitoring
 * logic for the PERFUMIA system.
 *
 * Payment status is treated as provider-controlled.
 * Administrative APIs do not manually overwrite
 * Stripe payment state.
 *
 * @author Eman
 */

import {
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import {
    PrismaService,
} from '../../prisma/prisma.service.js';

import {
    AdminPaymentsQueryDto,
} from './dto/admin-payments-query.dto.js';

import {
    AdminPaymentEventsQueryDto,
} from './dto/admin-payment-events-query.dto.js';

@Injectable()
export class AdminPaymentsService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    /**
     * Retrieves payments with administrative
     * filtering and pagination.
     */
    async findAll(
        query: AdminPaymentsQueryDto,
    ) {
        const [
            payments,
            users,
            orders,
        ] =
            await Promise.all([
                this.prisma.db.orm.public.Payment.all(),

                this.prisma.db.orm.public.User.all(),

                this.prisma.db.orm.public.Order.all(),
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

        const orderMap =
            new Map(
                orders.map(
                    (order) => [
                        order.id,
                        order,
                    ],
                ),
            );

        let results =
            payments.map(
                (payment) => {
                    const order =
                        orderMap.get(
                            payment.orderId,
                        ) ?? null;

                    const user =
                        payment.userId
                            ? userMap.get(
                                payment.userId,
                            ) ?? null
                            : null;

                    return {
                        ...payment,

                        customerType:
                            payment.userId
                                ? 'registered'
                                : 'guest',

                        user:
                            this.sanitizeUser(
                                user,
                            ),

                        order,
                    };
                },
            );

        if (query.provider) {
            results =
                results.filter(
                    (payment) =>
                        payment.provider ===
                        query.provider,
                );
        }

        if (query.status) {
            results =
                results.filter(
                    (payment) =>
                        payment.status ===
                        query.status,
                );
        }

        if (
            query.customerType ===
            'registered'
        ) {
            results =
                results.filter(
                    (payment) =>
                        payment.userId !==
                        null,
                );
        }

        if (
            query.customerType ===
            'guest'
        ) {
            results =
                results.filter(
                    (payment) =>
                        payment.userId ===
                        null,
                );
        }

        if (query.userId) {
            results =
                results.filter(
                    (payment) =>
                        payment.userId ===
                        query.userId,
                );
        }

        if (query.orderId) {
            results =
                results.filter(
                    (payment) =>
                        payment.orderId ===
                        query.orderId,
                );
        }

        if (query.currency) {
            const currency =
                query.currency
                    .trim()
                    .toUpperCase();

            results =
                results.filter(
                    (payment) =>
                        payment.currency
                            .toUpperCase() ===
                        currency,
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
                        (payment) => {
                            const user =
                                payment.user;

                            const order =
                                payment.order;

                            return (
                                payment.id
                                    .toLowerCase()
                                    .includes(
                                        search,
                                    ) ||

                                payment.stripePaymentIntentId
                                    ?.toLowerCase()
                                    .includes(
                                        search,
                                    ) === true ||

                                payment.stripeCheckoutSessionId
                                    ?.toLowerCase()
                                    .includes(
                                        search,
                                    ) === true ||

                                order?.orderNumber
                                    .toLowerCase()
                                    .includes(
                                        search,
                                    ) === true ||

                                order?.contactEmail
                                    ?.toLowerCase()
                                    .includes(
                                        search,
                                    ) === true ||

                                order?.contactPhone
                                    ?.toLowerCase()
                                    .includes(
                                        search,
                                    ) === true ||

                                user?.email
                                    ?.toLowerCase()
                                    .includes(
                                        search,
                                    ) === true ||

                                user?.name
                                    ?.toLowerCase()
                                    .includes(
                                        search,
                                    ) === true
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
            'payments',
        );
    }

    /**
     * Retrieves complete information
     * about a specific payment.
     */
    async findOne(
        id: string,
    ) {
        const payment =
            await this.ensureExists(
                id,
            );

        const [
            user,
            order,
            events,
            supportTickets,
        ] =
            await Promise.all([
                payment.userId
                    ? this.prisma.db.orm.public.User.first({
                        id:
                            payment.userId,
                    })
                    : Promise.resolve(
                        null,
                    ),

                this.prisma.db.orm.public.Order.first({
                    id:
                        payment.orderId,
                }),

                this.prisma.db.orm.public.PaymentEvent
                    .where({
                        paymentId:
                            payment.id,
                    })
                    .all(),

                this.prisma.db.orm.public.SupportTicket
                    .where({
                        paymentId:
                            payment.id,
                    })
                    .all(),
            ]);

        events.sort(
            (a, b) =>
                this.toTimestamp(
                    b.createdAt,
                ) -
                this.toTimestamp(
                    a.createdAt,
                ),
        );

        return {
            success: true,

            payment,

            customer: {
                type:
                    payment.userId
                        ? 'registered'
                        : 'guest',

                user:
                    this.sanitizeUser(
                        user,
                    ),

                contactEmail:
                    order?.contactEmail ??
                    null,

                contactPhone:
                    order?.contactPhone ??
                    null,
            },

            order,

            events,

            supportTickets,
        };
    }

    /**
     * Retrieves provider payment events.
     */
    async findEvents(
        query: AdminPaymentEventsQueryDto,
    ) {
        let events =
            await this.prisma.db.orm.public.PaymentEvent.all();

        if (query.paymentId) {
            events =
                events.filter(
                    (event) =>
                        event.paymentId ===
                        query.paymentId,
                );
        }

        if (query.eventType) {
            const eventType =
                query.eventType
                    .trim()
                    .toLowerCase();

            if (eventType) {
                events =
                    events.filter(
                        (event) =>
                            event.eventType
                                .toLowerCase()
                                .includes(
                                    eventType,
                                ),
                    );
            }
        }

        if (
            query.processed !==
            undefined
        ) {
            events =
                events.filter(
                    (event) =>
                        event.processed ===
                        query.processed,
                );
        }

        events.sort(
            (a, b) =>
                this.toTimestamp(
                    b.createdAt,
                ) -
                this.toTimestamp(
                    a.createdAt,
                ),
        );

        return this.paginate(
            events,
            query.page,
            query.limit,
            'events',
        );
    }

    /**
     * Ensures that a payment exists.
     */
    private async ensureExists(
        id: string,
    ) {
        const payment =
            await this.prisma.db.orm.public.Payment.first({
                id,
            });

        if (!payment) {
            throw new NotFoundException(
                'Payment not found',
            );
        }

        return payment;
    }

    /**
     * Removes login-security information
     * from administrative customer responses.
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
     * Converts ORM date values into timestamps
     * for deterministic sorting.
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
     * Creates a consistent paginated response.
     */
    private paginate<T>(
        records: T[],
        requestedPage: number,
        limit: number,
        key: 'payments' | 'events',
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

            [key]:
                records.slice(
                    start,
                    start +
                    limit,
                ),
        };
    }
}