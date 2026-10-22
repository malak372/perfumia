import {
  IsArray,
  IsInt,
  Min,
  Max,
  ArrayMaxSize,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** Minimal details entered in the kiosk. Never send email, phone or guest token to AI. */
export class SuggestGiftMessageDto {
  @IsString()
  @MaxLength(80)
  recipientName!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  recipientAge?: number;

  @IsOptional()
  @IsIn(['Birthday', 'Anniversary', 'Thank you', 'Just because', ''])
  occasion?: string;

  @IsIn(['ar', 'en'])
  language!: 'ar' | 'en';

  @IsOptional()
  @IsIn(['calm', 'confident', 'elegant', 'cheerful', ''])
  personality?: string;

  @IsOptional()
  @IsIn(['classic', 'minimal', 'modern', 'expressive', ''])
  personalStyle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  personalDetails?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  fragranceFamilies?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  fragranceNotes?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  selectedPerfumeName?: string;
}
