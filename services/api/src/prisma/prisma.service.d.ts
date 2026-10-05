import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
export declare class PrismaService implements OnModuleInit, OnModuleDestroy {
    readonly db: import("@prisma/orm-postgres/runtime").PostgresClient<import("./contract.js").Contract>;
    onModuleInit(): Promise<void>;
    onModuleDestroy(): Promise<void>;
}
