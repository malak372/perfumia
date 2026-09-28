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
 * Defines the validated credentials required to sign in.
 *
 * @author Malak
 */
export class LoginDto {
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
}