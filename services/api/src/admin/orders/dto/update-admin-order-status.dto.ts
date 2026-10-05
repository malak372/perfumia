/**
 * @file update-admin-order-status.dto.ts
 * @description
 * Defines and validates administrative order
 * status transition requests.
 *
 * @author Eman
 */

import {
    IsIn,
} from 'class-validator';

export class UpdateAdminOrderStatusDto {
    @IsIn([
        'CREATED',
        'PENDING_PAYMENT',
        'PAID',
        'QUEUED',
        'PROCESSING',
        'COMPLETED',
        'FAILED',
        'CANCELLED',
    ])
    status!:
        | 'CREATED'
        | 'PENDING_PAYMENT'
        | 'PAID'
        | 'QUEUED'
        | 'PROCESSING'
        | 'COMPLETED'
        | 'FAILED'
        | 'CANCELLED';
}