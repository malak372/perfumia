import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

import {
  Type,
} from 'class-transformer';

export class AdminSupportTicketsQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsIn([
    'OPEN',
    'IN_PROGRESS',
    'RESOLVED',
    'CLOSED',
  ])
  status?:
    | 'OPEN'
    | 'IN_PROGRESS'
    | 'RESOLVED'
    | 'CLOSED';

  @IsOptional()
  @IsIn([
    'PAYMENT',
    'ORDER',
    'ACCOUNT',
    'HARDWARE',
    'DELIVERY',
    'OTHER',
  ])
  category?:
    | 'PAYMENT'
    | 'ORDER'
    | 'ACCOUNT'
    | 'HARDWARE'
    | 'DELIVERY'
    | 'OTHER';

  @IsOptional()
  @IsIn([
    'all',
    'registered',
    'guest',
  ])
  customerType?:
    | 'all'
    | 'registered'
    | 'guest' = 'all';

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsUUID()
  orderId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}
