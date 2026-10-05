import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateContactDto } from './dto/create-contact.dto.js';
export declare class ContactService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    create(userId: string | null, dto: CreateContactDto): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "ContactMessage", "public">>;
}
