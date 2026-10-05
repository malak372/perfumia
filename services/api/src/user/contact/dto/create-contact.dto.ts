import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Defines the validated Contact Us message submitted by a guest or authenticated user.
 *
 * @author Malak
 */
export class CreateContactDto {
  /**
   * Display name supplied by the user.
   */
  @IsString() @MinLength(2) @MaxLength(80) name!: string;
  /**
   * Email address associated with the request.
   */
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail() email!: string;
  /**
   * Short subject describing the message or support issue.
   */
  @IsString() @MinLength(3) @MaxLength(150) subject!: string;
  /**
   * Human-readable message content.
   */
  @IsString() @MinLength(5) @MaxLength(3000) message!: string;
}
