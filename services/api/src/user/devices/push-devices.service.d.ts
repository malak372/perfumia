import { FirebasePushService } from '../../firebase/firebase-push.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RegisterPushDeviceDto } from './dto/register-push-device.dto.js';
import { RemovePushDeviceDto } from './dto/remove-push-device.dto.js';
export declare class PushDevicesService {
    private readonly prisma;
    private readonly firebasePush;
    constructor(prisma: PrismaService, firebasePush: FirebasePushService);
    list(userId: string): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "PushDevice", "public">[]>;
    register(userId: string, dto: RegisterPushDeviceDto): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "PushDevice", "public"> | null>;
    deactivate(userId: string, dto: RemovePushDeviceDto): Promise<{
        success: boolean;
    }>;
    sendTest(userId: string): Promise<{
        enabled: boolean;
        attempted: number;
        succeeded: number;
        failed: number;
        skipped?: undefined;
    } | {
        enabled: boolean;
        skipped: string;
        attempted: number;
        succeeded: number;
        failed: number;
    }>;
}
