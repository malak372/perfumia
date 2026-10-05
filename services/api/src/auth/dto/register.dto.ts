import {
  IsEmail,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

import {
  Transform,
} from 'class-transformer';

/**
 * Defines the validated payload required to create a new user account.
 *
 * @author Malak
 */
export class RegisterDto {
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
   * Account password supplied by the user.
   */
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;

  /**
   * Display name supplied by the user.
   */
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;
}