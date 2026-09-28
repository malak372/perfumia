import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

/**
 * Defines the notification and language preferences an authenticated user may update.
 *
 * @author Malak
 */
export class UpdateSettingsDto {
  /**
   * Whether general email notifications are enabled.
   */
  @IsOptional() @IsBoolean() emailNotifications?: boolean;
  /**
   * Whether push or realtime notification delivery is enabled.
   */
  @IsOptional() @IsBoolean() pushNotifications?: boolean;
  /**
   * Whether order-status notifications are enabled.
   */
  @IsOptional() @IsBoolean() orderUpdates?: boolean;
  /**
   * Whether payment notifications are enabled.
   */
  @IsOptional() @IsBoolean() paymentUpdates?: boolean;
  /**
   * Whether support-ticket notifications are enabled.
   */
  @IsOptional() @IsBoolean() supportUpdates?: boolean;
  /**
   * Whether optional promotional notifications are enabled.
   */
  @IsOptional() @IsBoolean() marketingNotifications?: boolean;
  /**
   * Preferred application language.
   */
  @IsOptional() @IsString() @IsIn(['en', 'ar']) language?: string;
}
