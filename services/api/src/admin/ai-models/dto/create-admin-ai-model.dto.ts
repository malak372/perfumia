/**
 * @file create-admin-ai-model.dto.ts
 * @description
 * Defines and validates the data required to create
 * an AI model configuration in the PERFUMIA system.
 *
 * @author Eman
 */

import {
    IsBoolean,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsObject,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';

import {
    Type,
} from 'class-transformer';

export class CreateAdminAiModelDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    name!: string;

    @IsIn([
        'OPENAI',
        'GOOGLE',
        'ANTHROPIC',
        'OTHER',
    ])
    provider!:
        | 'OPENAI'
        | 'GOOGLE'
        | 'ANTHROPIC'
        | 'OTHER';

    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    modelIdentifier!: string;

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
    @IsBoolean()
    enabled?: boolean;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    priority?: number;

    @IsOptional()
    @IsObject()
    configuration?: Record<
        string,
        unknown
    >;
}