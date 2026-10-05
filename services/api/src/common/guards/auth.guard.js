var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { ForbiddenException, Injectable, UnauthorizedException, } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SupabaseService } from '../../supabase/supabase.service.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { OPTIONAL_AUTH_KEY } from '../decorators/optional-auth.decorator.js';
let AuthGuard = class AuthGuard {
    reflector;
    supabase;
    prisma;
    constructor(reflector, supabase, prisma) {
        this.reflector = reflector;
        this.supabase = supabase;
        this.prisma = prisma;
    }
    async canActivate(context) {
        const isPublic = this.reflector.getAllAndOverride(IS_PUBLIC_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);
        if (isPublic)
            return true;
        const optionalAuth = this.reflector.getAllAndOverride(OPTIONAL_AUTH_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);
        const request = context.switchToHttp().getRequest();
        const authorization = request.headers.authorization;
        if (!authorization) {
            if (optionalAuth)
                return true;
            throw new UnauthorizedException('Authorization header is missing');
        }
        const [type, token] = authorization.split(' ');
        if (type !== 'Bearer' || !token || authorization.split(' ').length !== 2) {
            throw new UnauthorizedException('Invalid Authorization header');
        }
        const authUser = await this.supabase.verifyAccessToken(token);
        if (!authUser.email_confirmed_at) {
            throw new ForbiddenException('Email is not verified');
        }
        const profile = await this.prisma.db.orm.public.User.first({ id: authUser.id });
        if (!profile || profile.deletedAt) {
            throw new UnauthorizedException('User profile not found');
        }
        request.user = profile;
        return true;
    }
};
AuthGuard = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [Reflector,
        SupabaseService,
        PrismaService])
], AuthGuard);
export { AuthGuard };
//# sourceMappingURL=auth.guard.js.map