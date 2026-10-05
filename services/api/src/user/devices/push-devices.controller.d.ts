import { RegisterPushDeviceDto } from './dto/register-push-device.dto.js';
import { RemovePushDeviceDto } from './dto/remove-push-device.dto.js';
import { PushDevicesService } from './push-devices.service.js';
export declare class PushDevicesController {
    private readonly service;
    constructor(service: PushDevicesService);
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
