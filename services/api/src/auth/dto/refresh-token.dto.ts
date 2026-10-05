import {
  IsString,
  MinLength,
} from 'class-validator';

/**
 * Defines the validated payload used to refresh an authentication session.
 *
 * @author Malak
 */
export class RefreshTokenDto {
  /**
   * Supabase refresh token used to renew the session.
   */
  @IsString()
  @MinLength(10)
  refreshToken!: string;
}