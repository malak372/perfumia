import { Injectable } from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { GiftMessageAiService } from '../personalization/gift-message-ai.service.js';

export class GiftMessageDto {
  @IsString() @MaxLength(80) recipientName!: string;
  @IsOptional() @IsString() @MaxLength(80) occasion?: string;
  @IsOptional() @IsString() @MaxLength(80) personality?: string;
  @IsOptional() @IsString() @MaxLength(80) personalStyle?: string;
}

/** Legacy web route shares the reliable Google/OpenRouter fallback implementation.
 * Never routes models marked OPENAI to OpenRouter or hides a template as AI.
 */
@Injectable()
export class GiftMessageService {
  constructor(private readonly ai: GiftMessageAiService) {}

  generate(input: GiftMessageDto) {
    return this.ai.suggest({
      recipientName: input.recipientName,
      occasion: input.occasion,
      personality: input.personality,
      personalStyle: input.personalStyle,
      language: 'en',
    });
  }
}
