import { PrismaService } from '../prisma/prisma.service.js';
type EmailNotificationType = 'ORDER' | 'PAYMENT' | 'SUPPORT' | 'SYSTEM' | 'PROMOTION';
type TransactionalNotificationEmailInput = {
    userId: string;
    orderId?: string | null;
    type: EmailNotificationType | string;
    title: string;
    message: string;
};
export declare class EmailService {
    private readonly prisma;
    private readonly logger;
    private transporter;
    constructor(prisma: PrismaService);
    sendNotification(input: TransactionalNotificationEmailInput): Promise<{
        sent: boolean;
        reason: string;
        messageId?: undefined;
    } | {
        sent: boolean;
        messageId: string;
        reason?: undefined;
    }>;
    private loadContext;
    private templateFor;
    private emailAllowed;
    private getTransporter;
    private isEnabled;
    private fromName;
    private fromAddress;
    private booleanEnv;
    private toPlainText;
}
export {};
