/**
 * @file admin-ai-models-query.dto.ts
 * @description
 * Defines filtering, searching, and pagination options
 * for administrative AI model retrieval.
 *
 * @author Eman
 */

import {
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    Min,
} from 'class-validator';

import {
    Type,
} from 'class-transformer';

export class AdminAiModelsQueryDto {
    @IsOptional()
    @IsString()
    search?: string;

    @IsOptional()
    @IsIn([
        'OPENAI',
        'GOOGLE',
        'ANTHROPIC',
        'OTHER',
    ])
    provider?:
        | 'OPENAI'
        | 'GOOGLE'
        | 'ANTHROPIC'
        | 'OTHER';

    @IsOptional()
    @IsIn([
        'PERFUME_RECOMMENDATION',
        'TEXT_GENERATION',
        'OTHER',
    ])
    purpose?:
        | 'PERFUME_RECOMMENDATION'
        | 'TEXT_GENERATION'
        | 'OTHER';

    @IsOptional()
    @IsIn([
        'enabled',
        'disabled',
        'all',
    ])
    status?:
        | 'enabled'
        | 'disabled'
        | 'all' = 'all';

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit: number = 20;
}