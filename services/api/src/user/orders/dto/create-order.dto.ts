import { IsEmail, IsIn, IsOptional, IsPhoneNumber, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Defines the validated payload required to create a perfume gift order from a recommendation.
 *
 * @author Malak
 */
export class CreateOrderDto {
  /**
   * Identifier of the gift preference used to create the order.
   */
  @IsUUID() preferenceId!: string;
  /**
   * Identifier of the recommendation run from which the perfume was selected.
   */
  @IsUUID() recommendationRunId!: string;
  /**
   * Identifier of the selected recommended perfume.
   */
  @IsUUID() selectedPerfumeId!: string;
  /**
   * Client source from which the order was created.
   */
  @IsIn(['WEB', 'MOBILE', 'KIOSK']) source!: 'WEB' | 'MOBILE' | 'KIOSK';
  /**
   * Contact email used for guest order ownership and communication.
   */
  @IsOptional() @IsEmail() contactEmail?: string;
  /**
   * Optional contact phone number for the order.
   */
  @IsOptional() @IsString() @MaxLength(30) contactPhone?: string;
  /**
   * Type of personalization requested for the gift.
   */
  @IsOptional() @IsIn(['NONE', 'TEXT']) giftMessageType?: 'NONE' | 'TEXT';
  /**
   * Optional personalized text shown or printed with the gift.
   */
  @IsOptional() @IsString() @MaxLength(1000) messageText?: string;
}
