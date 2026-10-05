import { IsString, MaxLength, MinLength } from 'class-validator';
/**
 * Defines the validated payload used to complete password recovery.
 *
 * @author Malak
 */
export class ResetPasswordDto {
  /**
   * Recovery access token issued by Supabase.
   */
  @IsString() @MinLength(20) accessToken!: string;
  /**
   * New password that will replace the current password.
   */
  @IsString() @MinLength(8) @MaxLength(72) newPassword!: string;
}
