/**
 * @file admin-dashboard.service.ts
 * @description
 * Provides the business logic for the PERFUMIA Admin Dashboard.
 * The service collects data from the database and generates a centralized
 * overview of users, perfumes, inventory, orders, payments, hardware jobs,
 * support tickets, and contact messages.
 *
 * @author Eman
 */

import {
    Injectable,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * Service responsible for generating administrative dashboard statistics.
 *
 * Dashboard information is collected from multiple system entities and
 * processed into summarized statistics for administrative monitoring.
 *
 * @author Eman
 */
@Injectable()
export class AdminDashboardService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    /**
     * Retrieves and calculates the main dashboard statistics.
     *
     * Database queries are executed concurrently to reduce the total
     * time required to collect dashboard information.
     *
     * The generated statistics include:
     * - User account statistics.
     * - Perfume availability.
     * - Inventory quantities and reservations.
     * - Order processing statistics.
     * - Payment status statistics.
     * - Hardware job activity and errors.
     * - Support tickets and contact messages.
     * - Pre-generated box QR assignment statistics.
     *
     * @returns An object containing the summarized administrative statistics.
     */
    async getDashboard() {
        const [
            users,
            perfumes,
            bins,
            orders,
            payments,
            hardwareJobs,
            supportTickets,
            contactMessages,
            qrCodes,
        ] = await Promise.all([
            this.prisma.db.orm.public.User.all(),

            this.prisma.db.orm.public.Perfume.all(),

            this.prisma.db.orm.public.Bin.all(),

            this.prisma.db.orm.public.Order.all(),

            this.prisma.db.orm.public.Payment.all(),

            this.prisma.db.orm.public.HardwareJob.all(),

            this.prisma.db.orm.public.SupportTicket.all(),

            this.prisma.db.orm.public.ContactMessage.all(),

            this.prisma.db.orm.public.QrCode.all(),
        ]);

        // Excludes soft-deleted user accounts.
        const activeUsers =
            users.filter(
                (user) => !user.deletedAt,
            );

        // Includes perfumes currently available in the system.
        const activePerfumes =
            perfumes.filter(
                (perfume) => perfume.active,
            );

        // Identifies successfully completed payments.
        const paidPayments =
            payments.filter(
                (payment) =>
                    payment.status === 'PAID',
            );

        // Includes support tickets that still require attention.
        const openSupportTickets =
            supportTickets.filter(
                (ticket) =>
                    ticket.status === 'OPEN' ||
                    ticket.status === 'IN_PROGRESS',
            );

        // Identifies contact messages that have not yet been processed.
        const newContactMessages =
            contactMessages.filter(
                (message) =>
                    message.status === 'NEW',
            );

        // Includes orders currently waiting for or undergoing processing.
        const processingOrders =
            orders.filter(
                (order) =>
                    order.status === 'QUEUED' ||
                    order.status === 'PROCESSING',
            );

        // Identifies orders that failed during processing.
        const failedOrders =
            orders.filter(
                (order) =>
                    order.status === 'FAILED',
            );

        // Identifies hardware jobs that encountered an error.
        const hardwareErrors =
            hardwareJobs.filter(
                (job) =>
                    job.status === 'ERROR',
            );

        return {
            success: true,

            statistics: {
                users: {
                    total: users.length,
                    active: activeUsers.length,
                    deleted:
                        users.length -
                        activeUsers.length,
                },

                perfumes: {
                    total: perfumes.length,
                    active: activePerfumes.length,
                    inactive:
                        perfumes.length -
                        activePerfumes.length,
                },

                inventory: {
                    bins: bins.length,

                    totalQuantity:
                        bins.reduce(
                            (
                                total,
                                bin,
                            ) =>
                                total +
                                bin.quantity,
                            0,
                        ),

                    totalReservedQuantity:
                        bins.reduce(
                            (
                                total,
                                bin,
                            ) =>
                                total +
                                bin.reservedQuantity,
                            0,
                        ),
                },

                orders: {
                    total: orders.length,

                    processing:
                        processingOrders.length,

                    completed:
                        orders.filter(
                            (order) =>
                                order.status ===
                                'COMPLETED',
                        ).length,

                    failed:
                        failedOrders.length,

                    cancelled:
                        orders.filter(
                            (order) =>
                                order.status ===
                                'CANCELLED',
                        ).length,
                },

                payments: {
                    total: payments.length,

                    paid:
                        paidPayments.length,

                    pending:
                        payments.filter(
                            (payment) =>
                                payment.status ===
                                'PENDING' ||
                                payment.status ===
                                'PROCESSING',
                        ).length,

                    failed:
                        payments.filter(
                            (payment) =>
                                payment.status ===
                                'FAILED',
                        ).length,

                    refunded:
                        payments.filter(
                            (payment) =>
                                payment.status ===
                                'REFUNDED' ||
                                payment.status ===
                                'PARTIALLY_REFUNDED',
                        ).length,
                },

                hardware: {
                    totalJobs:
                        hardwareJobs.length,

                    active:
                        hardwareJobs.filter(
                            (job) =>
                                ![
                                    'DONE',
                                    'ERROR',
                                    'CANCELLED',
                                ].includes(
                                    job.status,
                                ),
                        ).length,

                    errors:
                        hardwareErrors.length,
                },

                support: {
                    totalTickets:
                        supportTickets.length,

                    openTickets:
                        openSupportTickets.length,

                    newContactMessages:
                        newContactMessages.length,
                },

                qrCodes: {
                    total:
                        qrCodes.length,

                    assigned:
                        qrCodes.filter(
                            (qr) =>
                                qr.giftId !== null,
                        ).length,

                    unassigned:
                        qrCodes.filter(
                            (qr) =>
                                qr.giftId === null,
                        ).length,
                },
            },
        };
    }
}