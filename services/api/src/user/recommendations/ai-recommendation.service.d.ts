import { PrismaService } from '../../prisma/prisma.service.js';
export type AiProviderName = 'GOOGLE' | 'OPENROUTER';
export interface AiRecommendationInput {
    age?: number;
    recipientGender?: 'FEMALE' | 'MALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
    interests: string[];
    budget: number;
    description?: string;
    preferredNotes: string[];
    fragrancePreferences: string[];
    intensity?: 'LIGHT' | 'MEDIUM' | 'STRONG';
    longevity?: 'SHORT' | 'MODERATE' | 'LONG';
    fragranceStyle?: string;
}
export interface AiPerfumeCandidate {
    id: string;
    name: string;
    brand: string;
    price: number;
    fragranceFamily: string;
    notes: string[];
    tags: string[];
    intensity: string | null;
    longevity: string | null;
    description: string | null;
    availableStock: number;
    ruleScore: number;
}
export interface AiRecommendationSelection {
    perfumeId: string;
    score: number;
    reason: string;
}
export interface AiRecommendationResult {
    aiModelId: string | null;
    provider: AiProviderName;
    modelIdentifier: string;
    engineVersion: string;
    selections: AiRecommendationSelection[];
}
export declare class AiRecommendationService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    rank(input: AiRecommendationInput, candidates: AiPerfumeCandidate[]): Promise<AiRecommendationResult | null>;
    private runModel;
    private resolveModels;
    private callGoogle;
    private callOpenRouter;
    private providerInput;
    private validateSelections;
    private parseSelections;
    private extractOpenRouterText;
    private extractGoogleText;
    private readJsonResponse;
    private fetchWithTimeout;
    private timeoutMs;
    private modelNumber;
    private optionalModelNumber;
    private positiveInteger;
    private asConfiguration;
}
