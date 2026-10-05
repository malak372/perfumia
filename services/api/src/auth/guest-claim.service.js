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
import { PrismaService } from '../prisma/prisma.service.js';
let GuestClaimService = class GuestClaimService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async claimByVerifiedEmail(userId, email) {
        const normalizedEmail = email
            .trim()
            .toLowerCase();
        const guestOrders = await this.prisma.db.orm.public.Order
            .where({
            userId: null,
            contactEmail: normalizedEmail,
        })
            .all();
        if (!guestOrders.length) {
            return {
                ordersLinked: 0,
                paymentsLinked: 0,
                preferencesLinked: 0,
                invoicesLinked: 0,
            };
        }
        const orderIds = guestOrders.map((order) => order.id);
        const preferenceIds = guestOrders.map((order) => order.preferenceId);
        return this.prisma.db.transaction(async (tx) => {
            const ordersLinked = await tx.orm.public.Order
                .where({
                userId: null,
                contactEmail: normalizedEmail,
            })
                .where((order) => order.id.in(orderIds))
                .updateAndCount({
                userId,
            });
            const preferencesLinked = await tx.orm.public.GiftPreference
                .where({
                userId: null,
            })
                .where((preference) => preference.id.in(preferenceIds))
                .updateAndCount({
                userId,
                guestTokenHash: null,
                guestTokenExpiresAt: null,
            });
            const paymentsLinked = await tx.orm.public.Payment
                .where({
                userId: null,
            })
                .where((payment) => payment.orderId.in(orderIds))
                .updateAndCount({
                userId,
            });
            const invoicesLinked = await tx.orm.public.Invoice
                .where({
                userId: null,
            })
                .where((invoice) => invoice.orderId.in(orderIds))
                .updateAndCount({
                userId,
            });
            return {
                ordersLinked,
                paymentsLinked,
                preferencesLinked,
                invoicesLinked,
            };
        });
    }
};
GuestClaimService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], GuestClaimService);
export { GuestClaimService };
//# sourceMappingURL=guest-claim.service.js.map