import { CreateContactDto } from './dto/create-contact.dto.js';
import { ContactService } from './contact.service.js';
export declare class ContactController {
    private readonly service;
    constructor(service: ContactService);
    create(req: any, dto: CreateContactDto): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "ContactMessage", "public">>;
}
