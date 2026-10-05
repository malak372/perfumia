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
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
function money(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed)
        ? parsed
        : 0;
}
let InvoicesService = class InvoicesService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(userId) {
        const invoices = await this.prisma.db.orm.public.Invoice
            .include('order')
            .include('payment')
            .where({ userId })
            .orderBy((invoice) => invoice.issuedAt.desc())
            .all();
        return invoices.map((invoice) => this.format(invoice));
    }
    async get(userId, invoiceId) {
        const invoice = await this.prisma.db.orm.public.Invoice
            .include('order')
            .include('payment')
            .where({
            id: invoiceId,
            userId,
        })
            .first();
        if (!invoice) {
            throw new NotFoundException('Invoice not found');
        }
        return this.format(invoice);
    }
    async ensureForPaidPaymentInTransaction(tx, payment, order) {
        const existing = await tx.orm.public.Invoice.first({
            orderId: order.id,
        });
        if (existing) {
            return existing;
        }
        return tx.orm.public.Invoice.create({
            invoiceNumber: this.invoiceNumber(),
            userId: payment.userId ?? null,
            orderId: order.id,
            paymentId: payment.id,
            contactEmail: order.contactEmail ?? null,
            subtotal: payment.amount,
            total: payment.amount,
            currency: payment.currency,
            status: 'ISSUED',
        });
    }
    invoiceNumber() {
        return `INV-${Date.now()}-${randomBytes(3)
            .toString('hex')
            .toUpperCase()}`;
    }
    format(invoice) {
        return {
            ...invoice,
            subtotal: money(invoice.subtotal),
            total: money(invoice.total),
            payment: invoice.payment
                ? {
                    ...invoice.payment,
                    amount: money(invoice.payment.amount),
                }
                : null,
        };
    }
};
InvoicesService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], InvoicesService);
export { InvoicesService };
//# sourceMappingURL=invoices.service.js.map