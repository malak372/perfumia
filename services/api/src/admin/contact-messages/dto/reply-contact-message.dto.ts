/**
 * @file reply-contact-message.dto.ts
 * @description
 * Defines and validates administrative replies
 * to contact messages.
 *
 * @author Eman
 */

import {
    IsString,
    MaxLength,
    MinLength,
} from 'class-validator';

export class ReplyContactMessageDto {
    @IsString()
    @MinLength(1)
    @MaxLength(5000)
    reply!: string;
}