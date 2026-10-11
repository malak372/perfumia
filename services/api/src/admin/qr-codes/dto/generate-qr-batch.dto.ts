import {
  IsInt,
  IsNumber,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';

import {
  Type,
} from 'class-transformer';

/**
 * Defines one printable batch of pre-generated PERFUMIA box QR codes.
 *
 * The dimensions are the final physical PDF page dimensions in centimetres.
 * One unique QR design is placed on each PDF page.
 */
export class GenerateQrBatchDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quantity!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(8)
  @Max(100)
  widthCm!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(8)
  @Max(100)
  heightCm!: number;

  @IsOptional()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  backgroundColor?: string;
}
