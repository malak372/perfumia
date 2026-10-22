import {
  Controller,
  Body,
  Get,
  Headers,
  Param,
  Post,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiTags,
} from '@nestjs/swagger';
import {
  FileInterceptor,
} from '@nestjs/platform-express';

import { OptionalAuth } from '../../common/decorators/optional-auth.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { PersonalizationService } from './personalization.service.js';
import { GiftMessageAiService } from './gift-message-ai.service.js';
import { SuggestGiftMessageDto } from './dto/suggest-gift-message.dto.js';

/**
 * Provides voice-personalization upload and the public recipient gift page.
 *
 * @author Malak
 */
@ApiTags('Gift Personalization')
@Controller()
export class PersonalizationController {
  constructor(
    private readonly service: PersonalizationService,
    private readonly giftMessageAi: GiftMessageAiService,
  ) {}

  /** Gift-message preview: no order is created. Model keys never leave the server. */
  @Public()
  @RateLimit(10, 60_000)
  @Post('user/personalization/suggest-message')
  suggestMessage(@Body() input: SuggestGiftMessageDto) {
    return this.giftMessageAi.suggest(input);
  }

  /**
   * Uploads or replaces the voice message for an order configured as VOICE.
   * Authenticated users use their bearer token; guest orders use X-Guest-Token.
   *
   * POST /user/orders/:orderId/personalization/voice
   */
  @OptionalAuth()
  @RateLimit(20, 60_000)
  @Post('user/orders/:orderId/personalization/voice')
  @UseInterceptors(
    FileInterceptor(
      'file',
      {
        limits: {
          fileSize:
            10 * 1024 * 1024,
          files:
            1,
        },
      },
    ),
  )
  @ApiConsumes(
    'multipart/form-data',
  )
  @ApiBody({
    schema: {
      type:
        'object',
      required: [
        'file',
      ],
      properties: {
        file: {
          type:
            'string',
          format:
            'binary',
        },
      },
    },
  })
  uploadVoice(
    @Req()
    req: any,
    @Headers('x-guest-token')
    guestToken: string | undefined,
    @Param('orderId')
    orderId: string,
    @UploadedFile()
    file: any,
  ) {
    return this.service.uploadVoiceForOrder(
      req.user ?? null,
      orderId,
      guestToken,
      file,
    );
  }

  /**
   * Returns the public personalized gift content resolved from the QR token
   * that was scanned from and already printed on the physical box.
   *
   * GET /gift/:token
   */
  @Public()
  @RateLimit(120, 60_000)
  @Get('gift/:token')
  getGift(
    @Param('token')
    token: string,
  ) {
    return this.service.getPublicGift(
      token,
    );
  }
}
