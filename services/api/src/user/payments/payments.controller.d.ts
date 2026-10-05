import { PaymentsService } from './payments.service.js';
export declare class PaymentsController {
    private readonly service;
    constructor(service: PaymentsService);
    createIntent(req: any, orderId: string, guestToken: string | undefined): Promise<{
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
    stripeWebhook(req: any, signature?: string): Promise<{
        ignored?: boolean | undefined;
        duplicate?: boolean | undefined;
        received: boolean;
    }>;
}
