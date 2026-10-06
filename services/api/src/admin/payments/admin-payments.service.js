var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, NotFoundException, } from '@nestjs/common';
import { PrismaService, } from '../../prisma/prisma.service.js';
let AdminPaymentsService = class AdminPaymentsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(query) {
        const [payments, users, orders,] = await Promise.all([
            this.prisma.db.orm.public.Payment.all(),
            this.prisma.db.orm.public.User.all(),
            this.prisma.db.orm.public.Order.all(),
        ]);
        const userMap = new Map(users.map((user) => [
            user.id,
            user,
        ]));
        const orderMap = new Map(orders.map((order) => [
            order.id,
            order,
        ]));
        let results = payments.map((payment) => {
            const order = orderMap.get(payment.orderId) ?? null;
            const user = payment.userId
                ? userMap.get(payment.userId) ?? null
                : null;
            return {
                ...payment,
                customerType: payment.userId
                    ? 'registered'
                    : 'guest',
                user: this.sanitizeUser(user),
                order,
            };
        });
        if (query.provider) {
            results =
                results.filter((payment) => payment.provider ===
                    query.provider);
        }
        if (query.status) {
            results =
                results.filter((payment) => payment.status ===
                    query.status);
        }
        if (query.customerType ===
            'registered') {
            results =
                results.filter((payment) => payment.userId !==
                    null);
        }
        if (query.customerType ===
            'guest') {
            results =
                results.filter((payment) => payment.userId ===
                    null);
        }
        if (query.userId) {
            results =
                results.filter((payment) => payment.userId ===
                    query.userId);
        }
        if (query.orderId) {
            results =
                results.filter((payment) => payment.orderId ===
                    query.orderId);
        }
        if (query.currency) {
            const currency = query.currency
                .trim()
                .toUpperCase();
            results =
                results.filter((payment) => payment.currency
                    .toUpperCase() ===
                    currency);
        }
        if (query.search) {
            const search = query.search
                .trim()
                .toLowerCase();
            if (search) {
                results =
                    results.filter((payment) => {
                        const user = payment.user;
                        const order = payment.order;
                        return (payment.id
                            .toLowerCase()
                            .includes(search) ||
                            payment.stripePaymentIntentId
                                ?.toLowerCase()
                                .includes(search) === true ||
                            payment.stripeCheckoutSessionId
                                ?.toLowerCase()
                                .includes(search) === true ||
                            order?.orderNumber
                                .toLowerCase()
                                .includes(search) === true ||
                            order?.contactEmail
                                ?.toLowerCase()
                                .includes(search) === true ||
                            order?.contactPhone
                                ?.toLowerCase()
                                .includes(search) === true ||
                            user?.email
                                ?.toLowerCase()
                                .includes(search) === true ||
                            user?.name
                                ?.toLowerCase()
                                .includes(search) === true);
                    });
            }
        }
        results.sort((a, b) => this.toTimestamp(b.createdAt) -
            this.toTimestamp(a.createdAt));
        return this.paginate(results, query.page, query.limit, 'payments');
    }
    async findOne(id) {
        const payment = await this.ensureExists(id);
        const [user, order, events, supportTickets,] = await Promise.all([
            payment.userId
                ? this.prisma.db.orm.public.User.first({
                    id: payment.userId,
                })
                : Promise.resolve(null),
            this.prisma.db.orm.public.Order.first({
                id: payment.orderId,
            }),
            this.prisma.db.orm.public.PaymentEvent
                .where({
                paymentId: payment.id,
            })
                .all(),
            this.prisma.db.orm.public.SupportTicket
                .where({
                paymentId: payment.id,
            })
                .all(),
        ]);
        events.sort((a, b) => this.toTimestamp(b.createdAt) -
            this.toTimestamp(a.createdAt));
        return {
            success: true,
            payment,
            customer: {
                type: payment.userId
                    ? 'registered'
                    : 'guest',
                user: this.sanitizeUser(user),
                contactEmail: order?.contactEmail ??
                    null,
                contactPhone: order?.contactPhone ??
                    null,
            },
            order,
            events,
            supportTickets,
        };
    }
    async findEvents(query) {
        let events = await this.prisma.db.orm.public.PaymentEvent.all();
        if (query.paymentId) {
            events =
                events.filter((event) => event.paymentId ===
                    query.paymentId);
        }
        if (query.eventType) {
            const eventType = query.eventType
                .trim()
                .toLowerCase();
            if (eventType) {
                events =
                    events.filter((event) => event.eventType
                        .toLowerCase()
                        .includes(eventType));
            }
        }
        if (query.processed !==
            undefined) {
            events =
                events.filter((event) => event.processed ===
                    query.processed);
        }
        events.sort((a, b) => this.toTimestamp(b.createdAt) -
            this.toTimestamp(a.createdAt));
        return this.paginate(events, query.page, query.limit, 'events');
    }
    async ensureExists(id) {
        const payment = await this.prisma.db.orm.public.Payment.first({
            id,
        });
        if (!payment) {
            throw new NotFoundException('Payment not found');
        }
        return payment;
    }
    sanitizeUser(user) {
        if (!user) {
            return null;
        }
        const { failedLoginAttempts, lockLevel, lockedUntil, lastFailedLoginAt, ...safeUser } = user;
        return safeUser;
    }
    toTimestamp(value) {
        const timestamp = new Date(String(value)).getTime();
        return Number.isNaN(timestamp)
            ? 0
            : timestamp;
    }
    paginate(records, requestedPage, limit, key) {
        const total = records.length;
        const totalPages = total === 0
            ? 0
            : Math.ceil(total /
                limit);
        const page = totalPages === 0
            ? 1
            : Math.min(requestedPage, totalPages);
        const start = (page - 1) *
            limit;
        return {
            success: true,
            pagination: {
                page,
                limit,
                total,
                totalPages,
                hasNextPage: page <
                    totalPages,
                hasPreviousPage: page >
                    1,
            },
            [key]: records.slice(start, start +
                limit),
        };
    }
};
AdminPaymentsService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], AdminPaymentsService);
export { AdminPaymentsService };
//# sourceMappingURL=admin-payments.service.js.map