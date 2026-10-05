import { PersonalizationService } from './personalization.service.js';
export declare class PersonalizationController {
    private readonly service;
    constructor(service: PersonalizationService);
    uploadVoice(req: any, guestToken: string | undefined, orderId: string, file: any): Promise<{
        orderId: string;
        type: any;
        voiceReady: boolean;
        uploadedAt: import("temporal-spec").Temporal.Instant;
    }>;
    getGift(token: string): Promise<{
        recipientName: string | null;
        type: "NONE" | "TEXT" | "VOICE";
        messageText: string | null;
        audioUrl: string | null;
        brand: string;
    }>;
}
