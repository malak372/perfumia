import {
  IsUUID,
} from 'class-validator';

/**
 * Manual/recovery association request.
 * Normal production association is performed by the hardware webcam flow.
 */
export class AssignQrCodeDto {
  @IsUUID()
  orderId!: string;
}
