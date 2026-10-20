/**
 * @file update-admin-perfume.dto.ts
 * @description
 * Defines and validates the data that an administrator can provide
 * when updating an existing perfume in the PERFUMIA system.
 * All fields are optional to support partial updates.
 *
 * @author Eman
 */

import {
    ArrayMaxSize,
    IsArray,
    IsBoolean,
    IsIn,
    IsNumber,
    IsOptional,
    IsString,
    Matches,
    MaxLength,
    Min,
} from 'class-validator';

import {
    Type,
} from 'class-transformer';

/**
 * Data Transfer Object used for administrative perfume updates.
 *
 * Supports updating perfume identification, pricing, fragrance
 * characteristics, descriptive information, image reference,
 * and availability status.
 */
export class UpdateAdminPerfumeDto {
    /**
     * Optional updated stock keeping unit of the perfume.
     */
    @IsOptional()
    @IsString()
    @MaxLength(80)
    sku?: string;

    /**
     * Optional updated display name of the perfume.
     */
    @IsOptional()
    @IsString()
    @MaxLength(150)
    name?: string;

    /**
     * Optional updated brand or manufacturer of the perfume.
     */
    @IsOptional()
    @IsString()
    @MaxLength(150)
    brand?: string;

    /**
     * Optional updated selling price.
     *
     * The value must be non-negative and may contain
     * a maximum of two decimal places.
     */
    @IsOptional()
    @Type(() => Number)
    @IsNumber({
        maxDecimalPlaces: 2,
    })
    @Min(0)
    price?: number;

    /**
     * Optional updated fragrance family.
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    fragranceFamily?: string;

    /**
     * Optional updated collection of fragrance notes.
     * A maximum of 30 notes can be provided.
     */
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(30)
    @IsString({
        each: true,
    })
    notes?: string[];

    /**
     * Optional updated tags used to categorize and
     * describe the perfume.
     * A maximum of 30 tags can be provided.
     */
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(30)
    @IsString({
        each: true,
    })
    tags?: string[];

    /**
     * Optional updated fragrance intensity classification.
     */
    @IsOptional()
    @IsIn([
        'LIGHT',
        'MEDIUM',
        'STRONG',
    ])
    intensity?:
        | 'LIGHT'
        | 'MEDIUM'
        | 'STRONG';

    /**
     * Optional updated fragrance longevity classification.
     */
    @IsOptional()
    @IsIn([
        'SHORT',
        'MODERATE',
        'LONG',
    ])
    longevity?:
        | 'SHORT'
        | 'MODERATE'
        | 'LONG';

    /**
     * Optional updated detailed description of the perfume.
     */
    @IsOptional()
    @IsString()
    @MaxLength(5000)
    description?: string;

    /**
     * Optional updated storage path referencing the perfume image.
     */
    @IsOptional()
    @IsString()
    @MaxLength(500)
    imageStoragePath?: string;

    /**
     * Optional availability status of the perfume.
     *
     * Determines whether the perfume is active within the system.
     */
    @IsOptional()
    @IsBoolean()
    active?: boolean;

    @IsOptional()
    @IsString()
    @MaxLength(150)
    collection?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(40)
    size?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    gender?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    country?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    referenceCode?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(80)
    barcode?: string | null;

    @IsOptional()
    @IsString()
    @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
    productionDate?: string | null;

    @IsOptional()
    @IsString()
    @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
    expirationDate?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    shortDescription?: string | null;

}