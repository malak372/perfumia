import { IsString, MaxLength, MinLength } from 'class-validator';
/**
 * Defines the validated payload required to change an authenticated user password.
 *
 * @author Malak
 */
export class ChangePasswordDto {
  /**
   * Current account password used to authorize the change.
   */
  @IsString() @MinLength(8) @MaxLength(72) currentPassword!: string;
  /**
   * New password that will replace the current password.
   */
  @IsString() @MinLength(8) @MaxLength(72) newPassword!: string;
}
