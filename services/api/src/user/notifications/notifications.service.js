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
import { Injectable, NotFoundException, } from '@nestjs/common';
import { EmailService } from '../../email/email.service.js';
import { FirebasePushService } from '../../firebase/firebase-push.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RealtimeGateway } from '../../realtime/realtime.gateway.js';
let NotificationsService = class NotificationsService {
    prisma;
    realtime;
    firebasePush;
    email;
    constructor(prisma, realtime, firebasePush, email) {
        this.prisma = prisma;
        this.realtime = realtime;
        this.firebasePush = firebasePush;
        this.email = email;
    }
    async list(userId) {
        return this.prisma.db.orm.public.Notification
            .where({ userId })
            .orderBy((notification) => notification.createdAt.desc())
            .all();
    }
    async markRead(userId, id) {
        const notification = await this.prisma.db.orm.public.Notification.first({
            id,
            userId,
        });
        if (!notification) {
            throw new NotFoundException('Notification not found');
        }
        return this.prisma.db.orm.public.Notification
            .where({ id, userId })
            .update({
            read: true,
            readAt: Temporal.Now.instant(),
        });
    }
    async markAllRead(userId) {
        const updated = await this.prisma.db.orm.public.Notification
            .where({
            userId,
            read: false,
        })
            .updateAndCount({
            read: true,
            readAt: Temporal.Now.instant(),
        });
        return {
            updated,
        };
    }
    async create(input) {
        const notification = await this.createWithStore(this.prisma.db, input);
        this.emit(notification);
        return notification;
    }
    async createInTransaction(tx, input) {
        return this.createWithStore(tx, input);
    }
    emit(notification) {
        if (!notification) {
            return;
        }
        this.realtime.emitToUser(notification.userId, 'notification.created', notification);
        void this.firebasePush.sendToUser({
            userId: notification.userId,
            title: notification.title,
            body: notification.message,
            data: {
                notificationId: notification.id,
                type: notification.type,
                orderId: notification.orderId ??
                    null,
            },
        }).catch(() => undefined);
        void this.email.sendNotification({
            userId: notification.userId,
            orderId: notification.orderId ??
                null,
            type: notification.type,
            title: notification.title,
            message: notification.message,
        }).catch(() => undefined);
    }
    async createWithStore(store, input) {
        const enabled = await this.isCategoryEnabled(store, input.userId, input.type);
        if (!enabled) {
            return null;
        }
        if (input.dedupeKey) {
            const existing = await store.orm.public.Notification.first({
                dedupeKey: input.dedupeKey,
            });
            if (existing) {
                return null;
            }
        }
        try {
            return await store.orm.public.Notification.create({
                userId: input.userId,
                orderId: input.orderId ?? null,
                type: input.type,
                title: input.title,
                message: input.message,
                dedupeKey: input.dedupeKey ?? null,
                read: false,
            });
        }
        catch (error) {
            if (input.dedupeKey) {
                const existing = await store.orm.public.Notification.first({
                    dedupeKey: input.dedupeKey,
                });
                if (existing) {
                    return null;
                }
            }
            throw error;
        }
    }
    async isCategoryEnabled(store, userId, type) {
        if (type === 'SYSTEM') {
            return true;
        }
        const settings = await store.orm.public.UserSettings.first({
            userId,
        });
        if (!settings) {
            return type !== 'PROMOTION';
        }
        if (type === 'ORDER') {
            return settings.orderUpdates;
        }
        if (type === 'PAYMENT') {
            return settings.paymentUpdates;
        }
        if (type === 'SUPPORT') {
            return settings.supportUpdates;
        }
        if (type === 'PROMOTION') {
            return settings.marketingNotifications;
        }
        return true;
    }
};
NotificationsService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        RealtimeGateway,
        FirebasePushService,
        EmailService])
], NotificationsService);
export { NotificationsService };
//# sourceMappingURL=notifications.service.js.map