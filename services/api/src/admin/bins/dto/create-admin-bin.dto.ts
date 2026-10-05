/**
 * @file create-admin-bin.dto.ts
 * @description
 * Defines and validates the data required to create a storage bin.
 *
 * @author Eman
 */

import {
    IsIn,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
    Min,
} from 'class-validator';

import {
    Type,
} from 'class-transformer';

export class CreateAdminBinDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    code!: string;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    row!: number;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    column!: number;

    @IsOptional()
    @IsIn([
        'ARUCO',
        'QR',
    ])
    markerType?: 'ARUCO' | 'QR';

    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    markerValue!: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    markerImagePath?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    capacity?: number;

    @IsOptional()
    @IsUUID()
    perfumeId?: string;
}