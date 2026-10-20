/**
 * @file create-admin-perfume.dto.ts
 * @description
 * Defines and validates the data required by an administrator
 * to create a new perfume in the PERFUMIA system.
 *
 * @author Eman
 */

import {
    ArrayMaxSize,
    IsArray,
    IsIn,
    IsNotEmpty,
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
 * Data Transfer Object used for administrative perfume creation.
 *
 * Validates the perfume's identification, pricing, fragrance
 * characteristics, descriptive information, and image reference
 * before the data is processed by the system.
 */
export class CreateAdminPerfumeDto {
    /**
     * Unique stock keeping unit used to identify the perfume.
     */
    @IsString()
    @IsNotEmpty()
    @MaxLength(80)
    sku!: string;

    /**
     * Display name of the perfume.
     */
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    name!: string;

    /**
     * Brand or manufacturer of the perfume.
     */
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    brand!: string;

    /**
     * Selling price of the perfume.
     *
     * The value must be non-negative and may contain
     * a maximum of two decimal places.
     */
    @Type(() => Number)
    @IsNumber({
        maxDecimalPlaces: 2,
    })
    @Min(0)
    price!: number;

    /**
     * Primary fragrance family of the perfume.
     */
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    fragranceFamily!: string;

    /**
     * Fragrance notes associated with the perfume.
     * A maximum of 30 notes can be provided.
     */
    @IsArray()
    @ArrayMaxSize(30)
    @IsString({
        each: true,
    })
    notes!: string[];

    /**
     * Tags used to categorize and describe the perfume.
     * A maximum of 30 tags can be provided.
     */
    @IsArray()
    @ArrayMaxSize(30)
    @IsString({
        each: true,
    })
    tags!: string[];

    /**
     * Optional fragrance intensity classification.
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
     * Optional fragrance longevity classification.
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
     * Optional detailed description of the perfume.
     */
    @IsOptional()
    @IsString()
    @MaxLength(5000)
    description?: string;

    /**
     * Optional storage path referencing the perfume image.
     */
    @IsOptional()
    @IsString()
    @MaxLength(500)
    imageStoragePath?: string;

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