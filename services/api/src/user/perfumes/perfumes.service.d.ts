import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
export declare class PerfumesService {
    private readonly prisma;
    private readonly storage;
    constructor(prisma: PrismaService, storage: StorageService);
    private withImage;
    list(): Promise<any[]>;
    getById(id: string): Promise<any>;
}
