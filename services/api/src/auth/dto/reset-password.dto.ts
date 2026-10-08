import { IsString, MaxLength, MinLength } from 'class-validator';
/** Recovery token hash from the one-use link sent by PERFUMIA via SMTP. */
export class ResetPasswordDto {
  @IsString() @MinLength(20) tokenHash!: string;
  @IsString() @MinLength(8) @MaxLength(72) newPassword!: string;
}
