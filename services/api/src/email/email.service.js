var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var EmailService_1;
import { Injectable, Logger, } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service.js';
import { genericNotificationTemplate } from './templates/generic-notification.template.js';
import { orderCancelledTemplate } from './templates/order-cancelled.template.js';
import { orderCompletedTemplate } from './templates/order-completed.template.js';
import { orderProcessingTemplate } from './templates/order-processing.template.js';
import { paymentFailedTemplate } from './templates/payment-failed.template.js';
import { paymentSuccessTemplate } from './templates/payment-success.template.js';
import { supportReplyTemplate } from './templates/support-reply.template.js';
let EmailService = EmailService_1 = class EmailService {
    prisma;
    logger = new Logger(EmailService_1.name);
    transporter = null;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async sendNotification(input) {
        if (!this.isEnabled()) {
            return {
                sent: false,
                reason: 'transactional_email_disabled',
            };
        }
        try {
            const context = await this.loadContext(input);
            if (!context.user?.email) {
                return {
                    sent: false,
                    reason: 'recipient_email_missing',
                };
            }
            const allowed = this.emailAllowed(context.settings, input.type);
            if (!allowed) {
                return {
                    sent: false,
                    reason: 'user_email_preference_disabled',
                };
            }
            const template = this.templateFor(input, context);
            const transporter = this.getTransporter();
            const info = await transporter.sendMail({
                from: {
                    name: this.fromName(),
                    address: this.fromAddress(),
                },
                to: context.user.email,
                subject: template.subject,
                html: template.html,
                text: this.toPlainText(template.html),
            });
            return {
                sent: true,
                messageId: info.messageId,
            };
        }
        catch (error) {
            this.logger.error(`Transactional email delivery failed for user ${input.userId}`, error instanceof Error
                ? error.stack
                : String(error));
            return {
                sent: false,
                reason: 'smtp_delivery_failed',
            };
        }
    }
    async loadContext(input) {
        const [user, settings, order,] = await Promise.all([
            this.prisma.db.orm.public.User.first({
                id: input.userId,
                deletedAt: null,
            }),
            this.prisma.db.orm.public.UserSettings.first({
                userId: input.userId,
            }),
            input.orderId
                ? this.prisma.db.orm.public.Order
                    .include('invoice')
                    .where({
                    id: input.orderId,
                })
                    .first()
                : Promise.resolve(null),
        ]);
        return {
            user,
            settings,
            order,
        };
    }
    templateFor(input, context) {
        const title = input.title
            .trim()
            .toLowerCase();
        const common = {
            customerName: context.user?.name ??
                null,
            orderNumber: context.order?.orderNumber ??
                null,
        };
        if (input.type === 'PAYMENT' &&
            title.includes('received')) {
            return paymentSuccessTemplate({
                ...common,
                invoiceNumber: context.order?.invoice
                    ?.invoiceNumber ??
                    null,
                total: context.order?.invoice
                    ?.total != null
                    ? String(context.order.invoice.total)
                    : context.order?.unitPrice != null
                        ? String(context.order.unitPrice)
                        : null,
                currency: context.order?.invoice
                    ?.currency ??
                    'USD',
            });
        }
        if (input.type === 'PAYMENT' &&
            title.includes('failed')) {
            return paymentFailedTemplate(common);
        }
        if (input.type === 'ORDER' &&
            title.includes('processing started')) {
            return orderProcessingTemplate(common);
        }
        if (input.type === 'ORDER' &&
            (title.includes('gift ready') ||
                title.includes('completed'))) {
            return orderCompletedTemplate(common);
        }
        if (input.type === 'ORDER' &&
            (title.includes('cancelled') ||
                title.includes('expired'))) {
            return orderCancelledTemplate({
                ...common,
                reason: input.message,
            });
        }
        if (input.type === 'SUPPORT') {
            return supportReplyTemplate({
                customerName: common.customerName,
                message: input.message,
            });
        }
        return genericNotificationTemplate({
            title: input.title,
            message: input.message,
            customerName: common.customerName,
            orderNumber: common.orderNumber,
        });
    }
    emailAllowed(settings, type) {
        if (settings &&
            !settings.emailNotifications) {
            return false;
        }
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
    getTransporter() {
        if (this.transporter) {
            return this.transporter;
        }
        this.transporter =
            nodemailer.createTransport({
                host: process.env.SMTP_HOST,
                port: Number(process.env.SMTP_PORT),
                secure: this.booleanEnv(process.env.SMTP_SECURE, true),
                auth: {
                    user: process.env.SMTP_USER,
                    pass: process.env.SMTP_PASSWORD,
                },
                pool: true,
                maxConnections: 3,
                maxMessages: 100,
            });
        return this.transporter;
    }
    isEnabled() {
        return this.booleanEnv(process.env
            .TRANSACTIONAL_EMAIL_ENABLED, false);
    }
    fromName() {
        return (process.env.EMAIL_FROM_NAME ??
            'PERFUMIA');
    }
    fromAddress() {
        return (process.env.EMAIL_FROM_ADDRESS ??
            process.env.SMTP_USER ??
            '');
    }
    booleanEnv(value, fallback) {
        if (!value) {
            return fallback;
        }
        return [
            'true',
            '1',
            'yes',
        ].includes(value
            .trim()
            .toLowerCase());
    }
    toPlainText(html) {
        return html
            .replace(/<style[\s\S]*?<\/style>/gi, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }
};
EmailService = EmailService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], EmailService);
export { EmailService };
//# sourceMappingURL=email.service.js.map