import {
  Transform,
  Type,
} from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/**
 * Trims, removes empty values, and normalizes string-array request input.
 *
 * @author Malak
 */
function trimStringArray(value: unknown): unknown {
  if (!Array.isArray(value)) {
    return value;
  }

  return value
    .map((item) =>
      typeof item === 'string'
        ? item.trim()
        : item,
    )
    .filter((item) => item !== '');
}

/**
 * Defines the recipient preferences used to generate perfume recommendations.
 *
 * @author Malak
 */
export class CreateRecommendationDto {
  /**
   * Optional recipient name used for gift personalization.
   */
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  recipientName!: string;

  /**
   * Optional recipient age used as recommendation context.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  age?: number;

  /**
   * Optional recipient gender context for recommendation ranking.
   */
  @IsOptional()
  @IsIn([
    'FEMALE',
    'MALE',
    'OTHER',
    'PREFER_NOT_TO_SAY',
  ])
  recipientGender?:
    | 'FEMALE'
    | 'MALE'
    | 'OTHER'
    | 'PREFER_NOT_TO_SAY';

  /**
   * Recipient interests used as recommendation context.
   */
  @IsOptional()
  @Transform(({ value }) => trimStringArray(value))
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  interests?: string[];

  /**
   * Maximum perfume budget supplied by the customer.
   */
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  budget!: number;

  /**
   * Optional free-text description of recipient preferences.
   */
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  @MaxLength(500)
  description?: string;

  /**
   * Preferred fragrance notes supplied by the customer.
   */
  @IsOptional()
  @Transform(({ value }) => trimStringArray(value))
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  preferredNotes?: string[];

  /**
   * Preferred fragrance families or characteristics.
   */
  @IsOptional()
  @Transform(({ value }) => trimStringArray(value))
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  fragrancePreferences?: string[];

  /**
   * Preferred fragrance intensity.
   */
  @IsOptional()
  @IsIn(['LIGHT', 'MEDIUM', 'STRONG'])
  intensity?: 'LIGHT' | 'MEDIUM' | 'STRONG';

  /**
   * Preferred fragrance longevity.
   */
  @IsOptional()
  @IsIn(['SHORT', 'MODERATE', 'LONG'])
  longevity?: 'SHORT' | 'MODERATE' | 'LONG';

  /**
   * Optional style description used for recommendation ranking.
   */
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  @MaxLength(80)
  fragranceStyle?: string;
}
