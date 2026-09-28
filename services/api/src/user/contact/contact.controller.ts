import { Body, Controller, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { OptionalAuth } from '../../common/decorators/optional-auth.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { CreateContactDto } from './dto/create-contact.dto.js';
import { ContactService } from './contact.service.js';

/**
 * Provides the public Contact Us endpoint for guests and authenticated users.
 *
 * Base route:
 * /contact
 *
 * @author Malak
 */
@ApiTags('Contact')
@Controller('contact')
export class ContactController {
  constructor(private readonly service: ContactService) {}
  /**
   * Creates a Contact Us message for a guest or authenticated user.
   *
   * POST /contact
   */
  @OptionalAuth()
  @RateLimit(5, 10 * 60_000)
  @Post()
  create(@Req() req: any, @Body() dto: CreateContactDto) { return this.service.create(req.user?.id ?? null, dto); }
}
