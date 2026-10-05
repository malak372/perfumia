export declare function invoiceCreatedTemplate(input: {
    customerName?: string | null;
    invoiceNumber?: string | null;
    orderNumber?: string | null;
    total?: string | null;
    currency?: string | null;
}): {
    subject: string;
    html: string;
};
