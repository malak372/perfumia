export declare function genericNotificationTemplate(input: {
    title: string;
    message: string;
    customerName?: string | null;
    orderNumber?: string | null;
}): {
    subject: string;
    html: string;
};
