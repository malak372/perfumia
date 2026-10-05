import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

/**
 * Defines the validated payload required to open a user support ticket.
 *
 * @author Malak
 */
export class CreateTicketDto {
  /**
   * Optional related order identifier.
   */
  @IsOptional() @IsUUID() orderId?: string;
  /**
   * Optional related payment identifier.
   */
  @IsOptional() @IsUUID() paymentId?: string;
  /**
   * Support-ticket category selected by the user.
   */
  @IsIn(['PAYMENT', 'ORDER', 'ACCOUNT', 'HARDWARE', 'DELIVERY', 'OTHER'])
  category!: 'PAYMENT' | 'ORDER' | 'ACCOUNT' | 'HARDWARE' | 'DELIVERY' | 'OTHER';
  /**
   * Short subject describing the message or support issue.
   */
  @IsString() @MinLength(3) @MaxLength(150) subject!: string;
  /**
   * Human-readable message content.
   */
  @IsString() @MinLength(5) @MaxLength(3000) message!: string;
}
