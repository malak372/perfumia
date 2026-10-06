import {
  IsIn,
} from 'class-validator';

export class UpdateAdminSupportTicketStatusDto {
  @IsIn([
    'OPEN',
    'IN_PROGRESS',
    'RESOLVED',
    'CLOSED',
  ])
  status!:
    | 'OPEN'
    | 'IN_PROGRESS'
    | 'RESOLVED'
    | 'CLOSED';
}
