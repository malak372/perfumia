export declare class CreateTicketDto {
    orderId?: string;
    paymentId?: string;
    category: 'PAYMENT' | 'ORDER' | 'ACCOUNT' | 'HARDWARE' | 'DELIVERY' | 'OTHER';
    subject: string;
    message: string;
}
