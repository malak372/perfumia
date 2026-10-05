import { CreateRecommendationDto } from './dto/create-recommendation.dto.js';
import { RecommendationsService } from './recommendations.service.js';
export declare class RecommendationsController {
    private readonly service;
    constructor(service: RecommendationsService);
    create(req: any, dto: CreateRecommendationDto): Promise<{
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
}
