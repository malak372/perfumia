export declare class CreateOrderDto {
    preferenceId: string;
    recommendationRunId: string;
    selectedPerfumeId: string;
    source: 'WEB' | 'MOBILE' | 'KIOSK';
    contactEmail?: string;
    contactPhone?: string;
    giftMessageType?: 'NONE' | 'TEXT' | 'VOICE';
    messageText?: string;
}
