import { Module } from '@nestjs/common';
import { ContactController } from './contact.controller.js';
import { ContactService } from './contact.service.js';
/**
 * Registers the Contact Us controller and service.
 *
 * @author Malak
 */
@Module({ controllers: [ContactController], providers: [ContactService] })
export class ContactModule {}
