import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * Registers or refreshes one Firebase installation owned by the authenticated user.
 *
 * @author Malak
 */
export class RegisterPushDeviceDto {
  /**
   * Firebase Installation ID returned by the installed PERFUMIA application.
   */
  @IsString()
  @MinLength(8)
  @MaxLength(512)
  firebaseInstallationId!: string;

  /**
   * Platform that owns the Firebase installation.
   */
  @IsString()
  @IsIn([
    'ANDROID',
    'IOS',
    'WEB',
  ])
  platform!:
    | 'ANDROID'
    | 'IOS'
    | 'WEB';

  /**
   * Optional Firebase App ID snapshot for diagnostics.
   *
   * Example:
   * 1:123456789:android:abcdef
   */
  @IsOptional()
  @IsString()
  @MaxLength(512)
  firebaseAppId?: string;
}
