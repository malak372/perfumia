import {
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const ALLOWED_STATUSES = [
  'PICKING',
  'PLACING',
  'CLOSING',
  'CONVEYING',
  'QR_SCANNING',
  'DONE',
] as const;

/**
 * Defines the payload used by trusted hardware to report a new execution state.
 *
 * WAXING is entered automatically only after a pre-printed box QR is
 * successfully scanned and associated with the order.
 *
 * @author Malak
 */
export class UpdateHardwareStatusDto {
  /**
   * Requested status value.
   */
  @IsIn(
    ALLOWED_STATUSES,
  )
  status!:
    typeof ALLOWED_STATUSES[number];

  /**
   * Human-readable message content.
   */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  message?: string;

  /**
   * Optional structured metadata associated with the request.
   */
  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;
}
