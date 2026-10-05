var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, Injectable, } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';
let StorageService = class StorageService {
    supabase;
    constructor(supabase) {
        this.supabase = supabase;
    }
    async uploadFile(params) {
        const { bucket, path, buffer, contentType, upsert = false, } = params;
        const { data, error, } = await this.supabase.adminClient
            .storage
            .from(bucket)
            .upload(path, buffer, {
            contentType,
            upsert,
        });
        if (error) {
            throw new BadRequestException(error.message);
        }
        return data;
    }
    async removeFile(bucket, path) {
        const { data, error, } = await this.supabase.adminClient
            .storage
            .from(bucket)
            .remove([
            path,
        ]);
        if (error) {
            throw new BadRequestException(error.message);
        }
        return data;
    }
    async createSignedUrl(bucket, path, expiresIn = 3600) {
        const { data, error, } = await this.supabase.adminClient
            .storage
            .from(bucket)
            .createSignedUrl(path, expiresIn);
        if (error) {
            throw new BadRequestException(error.message);
        }
        return data;
    }
    getPublicUrl(bucket, path) {
        const { data, } = this.supabase.adminClient
            .storage
            .from(bucket)
            .getPublicUrl(path);
        return data;
    }
};
StorageService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [SupabaseService])
], StorageService);
export { StorageService };
//# sourceMappingURL=storage.service.js.map