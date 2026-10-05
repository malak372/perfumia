import { SupabaseService } from '../supabase/supabase.service.js';
export declare class StorageService {
    private readonly supabase;
    constructor(supabase: SupabaseService);
    uploadFile(params: {
        bucket: string;
        path: string;
        buffer: Buffer;
        contentType: string;
        upsert?: boolean;
    }): Promise<{
        id: string;
        path: string;
        fullPath: string;
    }>;
    removeFile(bucket: string, path: string): Promise<import("@supabase/storage-js").FileObject[]>;
    createSignedUrl(bucket: string, path: string, expiresIn?: number): Promise<{
        signedUrl: string;
    }>;
    getPublicUrl(bucket: string, path: string): {
        publicUrl: string;
    };
}
