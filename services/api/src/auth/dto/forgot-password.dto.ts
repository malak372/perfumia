import { Transform } from 'class-transformer';
import { IsEmail } from 'class-validator';
/**
 * Defines the validated payload used to request a password-recovery email.
 *
 * @author Malak
 */
export class ForgotPasswordDto {
  /**
   * Email address associated with the request.
   */
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  email!: string;
}
