export declare function paymentSuccessTemplate(input: {
    customerName?: string | null;
    orderNumber?: string | null;
    invoiceNumber?: string | null;
    total?: string | null;
    currency?: string | null;
}): {
    subject: string;
    html: string;
};
