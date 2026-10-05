import {
  IsEmail,
} from 'class-validator';

import {
  Transform,
} from 'class-transformer';

/**
 * Defines the validated payload used to request another email-verification code.
 *
 * @author Malak
 */
export class ResendVerificationDto {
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
}