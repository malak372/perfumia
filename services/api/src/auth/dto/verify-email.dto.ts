import {
  IsEmail,
  IsString,
  Matches,
} from 'class-validator';

import {
  Transform,
} from 'class-transformer';

/**
 * Defines the validated email-verification payload.
 *
 * @author Malak
 */
export class VerifyEmailDto {
  /**
   * Email address associated with the request.
   */
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim().toLowerCase()
      : value,
  )
  @IsEmail()
  email!: string;

  /**
   * Email verification code sent to the user.
   */
  @IsString()
  @Matches(/^\d{6}$/, {
    message: 'Verification code must contain exactly 6 digits',
  })
  code!: string;
}