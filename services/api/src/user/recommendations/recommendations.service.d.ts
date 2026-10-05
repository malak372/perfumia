import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
import { GuestAccessService } from '../guest/guest-access.service.js';
import { AiRecommendationService } from './ai-recommendation.service.js';
import { CreateRecommendationDto } from './dto/create-recommendation.dto.js';
export declare class RecommendationsService {
    private readonly prisma;
    private readonly storage;
    private readonly guestAccess;
    private readonly ai;
    constructor(prisma: PrismaService, storage: StorageService, guestAccess: GuestAccessService, ai: AiRecommendationService);
    create(userId: string | null, dto: CreateRecommendationDto): Promise<{
        guestToken?: string | undefined;
        guestTokenExpiresAt?: import("temporal-spec").Temporal.Instant | undefined;
        preferenceId: string;
        recommendationRunId: string;
        recommendationEngine: {
            type: string;
            provider: import("./ai-recommendation.service.js").AiProviderName;
            model: string;
        } | {
            type: string;
            provider: null;
            model: null;
        };
        recommendations: any[];
    }>;
    private buildCandidates;
    private toAiCandidate;
    private resolveFinalRecommendations;
}
