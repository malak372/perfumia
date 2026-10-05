import { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SupabaseService } from '../../supabase/supabase.service.js';
export declare class AuthGuard implements CanActivate {
    private readonly reflector;
    private readonly supabase;
    private readonly prisma;
    constructor(reflector: Reflector, supabase: SupabaseService, prisma: PrismaService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
