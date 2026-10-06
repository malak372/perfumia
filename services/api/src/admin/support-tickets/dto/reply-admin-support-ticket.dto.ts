import {
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ReplyAdminSupportTicketDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  reply!: string;

  @IsOptional()
  @IsBoolean()
  resolve?: boolean;
}
