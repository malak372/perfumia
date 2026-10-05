import { ConfigService } from '@nestjs/config';
import { SupabaseClient } from '@supabase/supabase-js';
export declare class SupabaseService {
    private readonly config;
    private readonly url;
    private readonly publishableKey;
    readonly adminClient: SupabaseClient;
    constructor(config: ConfigService);
    createPublicClient(): SupabaseClient<any, "public", "public", any, any>;
    verifyAccessToken(token: string): Promise<import("@supabase/auth-js").User>;
}
