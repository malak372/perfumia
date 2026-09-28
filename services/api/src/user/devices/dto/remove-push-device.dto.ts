import {
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * Identifies the Firebase installation that should stop receiving user push notifications.
 *
 * @author Malak
 */
export class RemovePushDeviceDto {
  /**
   * Firebase Installation ID previously registered for the user.
   */
  @IsString()
  @MinLength(8)
  @MaxLength(512)
  firebaseInstallationId!: string;
}
