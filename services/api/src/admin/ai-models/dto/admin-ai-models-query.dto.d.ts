export declare class AdminAiModelsQueryDto {
    search?: string;
    provider?: 'OPENAI' | 'GOOGLE' | 'ANTHROPIC' | 'OTHER';
    purpose?: 'PERFUME_RECOMMENDATION' | 'TEXT_GENERATION' | 'OTHER';
    status?: 'enabled' | 'disabled' | 'all';
    page: number;
    limit: number;
}
