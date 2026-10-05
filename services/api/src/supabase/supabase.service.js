var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, UnauthorizedException, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, } from '@supabase/supabase-js';
let SupabaseService = class SupabaseService {
    config;
    url;
    publishableKey;
    adminClient;
    constructor(config) {
        this.config = config;
        this.url =
            this.config.getOrThrow('SUPABASE_URL');
        this.publishableKey =
            this.config.getOrThrow('SUPABASE_PUBLISHABLE_KEY');
        const secretKey = this.config.getOrThrow('SUPABASE_SECRET_KEY');
        this.adminClient = createClient(this.url, secretKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
            },
        });
    }
    createPublicClient() {
        return createClient(this.url, this.publishableKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
            },
        });
    }
    async verifyAccessToken(token) {
        const client = this.createPublicClient();
        const { data: { user }, error, } = await client.auth.getUser(token);
        if (error || !user) {
            throw new UnauthorizedException('Invalid or expired access token');
        }
        return user;
    }
};
SupabaseService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ConfigService])
], SupabaseService);
export { SupabaseService };
//# sourceMappingURL=supabase.service.js.map