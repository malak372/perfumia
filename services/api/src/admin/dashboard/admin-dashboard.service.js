var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
let AdminDashboardService = class AdminDashboardService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getDashboard() {
        const [users, perfumes, bins, orders, payments, hardwareJobs, supportTickets, contactMessages,] = await Promise.all([
            this.prisma.db.orm.public.User.all(),
            this.prisma.db.orm.public.Perfume.all(),
            this.prisma.db.orm.public.Bin.all(),
            this.prisma.db.orm.public.Order.all(),
            this.prisma.db.orm.public.Payment.all(),
            this.prisma.db.orm.public.HardwareJob.all(),
            this.prisma.db.orm.public.SupportTicket.all(),
            this.prisma.db.orm.public.ContactMessage.all(),
        ]);
        const activeUsers = users.filter((user) => !user.deletedAt);
        const activePerfumes = perfumes.filter((perfume) => perfume.active);
        const paidPayments = payments.filter((payment) => payment.status === 'PAID');
        const openSupportTickets = supportTickets.filter((ticket) => ticket.status === 'OPEN' ||
            ticket.status === 'IN_PROGRESS');
        const newContactMessages = contactMessages.filter((message) => message.status === 'NEW');
        const processingOrders = orders.filter((order) => order.status === 'QUEUED' ||
            order.status === 'PROCESSING');
        const failedOrders = orders.filter((order) => order.status === 'FAILED');
        const hardwareErrors = hardwareJobs.filter((job) => job.status === 'ERROR');
        return {
            success: true,
            statistics: {
                users: {
                    total: users.length,
                    active: activeUsers.length,
                    deleted: users.length -
                        activeUsers.length,
                },
                perfumes: {
                    total: perfumes.length,
                    active: activePerfumes.length,
                    inactive: perfumes.length -
                        activePerfumes.length,
                },
                inventory: {
                    bins: bins.length,
                    totalQuantity: bins.reduce((total, bin) => total +
                        bin.quantity, 0),
                    totalReservedQuantity: bins.reduce((total, bin) => total +
                        bin.reservedQuantity, 0),
                },
                orders: {
                    total: orders.length,
                    processing: processingOrders.length,
                    completed: orders.filter((order) => order.status ===
                        'COMPLETED').length,
                    failed: failedOrders.length,
                    cancelled: orders.filter((order) => order.status ===
                        'CANCELLED').length,
                },
                payments: {
                    total: payments.length,
                    paid: paidPayments.length,
                    pending: payments.filter((payment) => payment.status ===
                        'PENDING' ||
                        payment.status ===
                            'PROCESSING').length,
                    failed: payments.filter((payment) => payment.status ===
                        'FAILED').length,
                    refunded: payments.filter((payment) => payment.status ===
                        'REFUNDED' ||
                        payment.status ===
                            'PARTIALLY_REFUNDED').length,
                },
                hardware: {
                    totalJobs: hardwareJobs.length,
                    active: hardwareJobs.filter((job) => ![
                        'DONE',
                        'ERROR',
                        'CANCELLED',
                    ].includes(job.status)).length,
                    errors: hardwareErrors.length,
                },
                support: {
                    totalTickets: supportTickets.length,
                    openTickets: openSupportTickets.length,
                    newContactMessages: newContactMessages.length,
                },
            },
        };
    }
};
AdminDashboardService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], AdminDashboardService);
export { AdminDashboardService };
//# sourceMappingURL=admin-dashboard.service.js.map