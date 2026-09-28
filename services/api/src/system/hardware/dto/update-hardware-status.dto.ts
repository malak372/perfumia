import {
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const ALLOWED_STATUSES = [
  'VERIFYING',
  'PICKING',
  'PLACING',
  'CLOSING',
  'PRINTING',
  'WAXING',
  'DONE',
] as const;

/**
 * Defines the payload used by trusted hardware to report a new execution state.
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
