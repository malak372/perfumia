import {
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * Defines the payload used by trusted hardware to report an execution error.
 *
 * @author Malak
 */
export class ReportHardwareErrorDto {
  /**
   * Machine-readable hardware error code.
   */
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  errorCode!: string;

  /**
   * Human-readable hardware error description.
   */
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  errorMessage!: string;

  /**
   * Optional structured metadata associated with the request.
   */
  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;
}
