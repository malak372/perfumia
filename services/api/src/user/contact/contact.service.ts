import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateContactDto } from './dto/create-contact.dto.js';

/**
 * Creates and stores Contact Us messages and associates them with an authenticated user when available.
 *
 * @author Malak
 */
@Injectable()
export class ContactService {
  constructor(private readonly prisma: PrismaService) {}
  /**
   * Stores a Contact Us message and links it to the authenticated user when available.
   */
  create(userId: string | null, dto: CreateContactDto) {
    return this.prisma.db.orm.public.ContactMessage.create({
      userId,
      name: dto.name.trim(),
      email: dto.email.trim().toLowerCase(),
      subject: dto.subject.trim(),
      message: dto.message.trim(),
      status: 'NEW',
    });
  }
}
