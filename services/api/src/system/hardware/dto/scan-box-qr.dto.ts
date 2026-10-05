import {
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * Defines the QR value reported by the camera after scanning the QR code
 * that was already printed on the physical gift box.
 *
 * The scanner may report either the raw UUID token or the complete
 * configured PERFUMIA gift URL containing that token.
 *
 * @author Malak
 */
export class ScanBoxQrDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  qrValue!: string;
}
