export declare class UpdateAdminAiModelDto {
    name?: string;
    provider?: 'OPENAI' | 'GOOGLE' | 'ANTHROPIC' | 'OTHER';
    modelIdentifier?: string;
    purpose?: 'PERFUME_RECOMMENDATION' | 'TEXT_GENERATION' | 'OTHER';
    enabled?: boolean;
    priority?: number;
    configuration?: Record<string, unknown>;
}
