/**
 * @file update-contact-message-status.dto.ts
 * @description
 * Defines administrative contact message
 * status update requests.
 *
 * @author Eman
 */

import {
    IsIn,
} from 'class-validator';

export class UpdateContactMessageStatusDto {
    @IsIn([
        'NEW',
        'READ',
        'CLOSED',
    ])
    status!:
        | 'NEW'
        | 'READ'
        | 'CLOSED';
}