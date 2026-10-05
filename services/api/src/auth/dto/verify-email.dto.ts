import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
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
  @MinLength(6)
  @MaxLength(10)
  @Matches(/^\d+$/, {
    message:
      'Verification code must contain digits only',
  })
  code!: string;
}