import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Defines the fields an authenticated user may update on their profile.
 *
 * @author Malak
 */
export class UpdateProfileDto {
  /**
   * Display name supplied by the user.
   */
  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;
}
