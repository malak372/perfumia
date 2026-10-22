import {
  IsEmail,
  ValidateIf,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Defines the validated payload required to create a perfume gift order from a recommendation.
 *
 * @author Malak
 */
export class CreateOrderDto {
  /**
   * Identifier of the gift preference used to create the order.
   */
  @IsUUID()
  preferenceId!: string;

  /**
   * Identifier of the recommendation run from which the perfume was selected.
   */
  @IsUUID()
  recommendationRunId!: string;

  /**
   * Identifier of the selected recommended perfume.
   */
  @IsUUID()
  selectedPerfumeId!: string;

  /**
   * Client source from which the order was created.
   */
  @IsIn([
    'WEB',
    'MOBILE',
    'KIOSK',
  ])
  source!:
    | 'WEB'
    | 'MOBILE'
    | 'KIOSK';

  /**
   * Contact email used for guest order ownership and communication.
   */
  @IsOptional()
  @IsEmail()
  contactEmail?: string;

  /**
   * Optional contact phone number for the order.
   */
  @IsOptional()
  @IsString()
  @MaxLength(30)
  contactPhone?: string;

  /**
   * Type of digital personalization requested for the gift.
   * VOICE audio is uploaded after order creation through the personalization endpoint.
   */
  @IsOptional()
  @IsIn([
    'NONE',
    'TEXT',
    'VOICE',
  ])
  giftMessageType?:
    | 'NONE'
    | 'TEXT'
    | 'VOICE';

  /**
   * Personalized text displayed when the recipient scans the gift QR.
   * Required when giftMessageType is TEXT; optional alongside VOICE audio.
   */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  messageText?: string;

  @IsOptional()
  @IsIn(['PICKUP', 'DELIVERY'])
  deliveryMethod!: 'PICKUP' | 'DELIVERY';

  @ValidateIf(o => o.deliveryMethod === 'DELIVERY')
  @IsString() @MaxLength(100)
  recipientFullName?: string;

  @ValidateIf(o => o.deliveryMethod === 'DELIVERY')
  @IsString() @MaxLength(30)
  recipientPhone?: string;

  @ValidateIf(o => o.deliveryMethod === 'DELIVERY')
  @IsString() @MaxLength(120)
  deliveryCity?: string;

  @ValidateIf(o => o.deliveryMethod === 'DELIVERY')
  @IsString() @MaxLength(120)
  deliveryArea?: string;

  @ValidateIf(o => o.deliveryMethod === 'DELIVERY')
  @IsString() @MaxLength(200)
  deliveryStreet?: string;

  @IsOptional() @IsString() @MaxLength(120)
  deliveryBuilding?: string;

  @IsOptional() @IsString() @MaxLength(500)
  deliveryNotes?: string;
}
