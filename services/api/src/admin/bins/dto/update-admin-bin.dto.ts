/**
 * @file update-admin-bin.dto.ts
 * @description
 * Defines the fields that may be updated for an existing storage bin.
 *
 * Inventory quantities are intentionally excluded and are managed
 * through the inventory management feature.
 *
 * @author Eman
 */

import {
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';

import {
    Type,
} from 'class-transformer';

export class UpdateAdminBinDto {
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    code?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    row?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    column?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    capacity?: number;
}