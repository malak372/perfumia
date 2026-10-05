import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RealtimeGateway } from '../../realtime/realtime.gateway.js';
import { GuestAccessService } from '../guest/guest-access.service.js';
import { InvoicesService } from '../invoices/invoices.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
export declare class PaymentsService {
    private readonly prisma;
    private readonly config;
    private readonly guestAccess;
    private readonly invoices;
    private readonly notifications;
    private readonly realtime;
    constructor(prisma: PrismaService, config: ConfigService, guestAccess: GuestAccessService, invoices: InvoicesService, notifications: NotificationsService, realtime: RealtimeGateway);
    createPaymentIntent(user: any | null, orderId: string, guestToken?: string): Promise<{
        paymentId: any;
        provider: string;
        clientSecret: any;
        amount: number;
        currency: any;
        status: any;
        reused: boolean;
    }>;
    list(userId: string): Promise<any[]>;
    get(userId: string, id: string): Promise<{
        amount: number;
        invoice: {
            subtotal: number;
            total: number;
            id: string;
            createdAt: any;
            updatedAt: any;
            userId: string | null;
            status: "ISSUED" | "VOID" | "REFUNDED";
            orderId: string;
            paymentId: string;
            contactEmail: string | null;
            currency: string;
            invoiceNumber: string;
            issuedAt: any;
        } | null;
        id: string;
        createdAt: any;
        provider: "STRIPE";
        updatedAt: any;
        userId: string | null;
        status: "CANCELLED" | "REFUNDED" | "PAID" | "PROCESSING" | "FAILED" | "PENDING" | "PARTIALLY_REFUNDED";
        orderId: string;
        currency: string;
        failureCode: string | null;
        failureMessage: string | null;
        paidAt: any;
        refundedAt: any;
        stripeCheckoutSessionId: string | null;
        stripePaymentIntentId: string | null;
    }>;
    verifyStripeSignature(rawBody: Buffer, signature: string): void;
    handleWebhook(event: any): Promise<{
        ignored?: boolean | undefined;
        duplicate?: boolean | undefined;
        received: boolean;
    }>;
    private finalizeSuccessfulPayment;
    private claimGuestOrder;
    private retrieveStripeIntent;
}
