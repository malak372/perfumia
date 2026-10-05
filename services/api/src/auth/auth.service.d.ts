import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AuthLockService } from './auth-lock.service.js';
import { GuestClaimService } from './guest-claim.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
import { ResendVerificationDto } from './dto/resend-verification.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
export declare class AuthService {
    private readonly prisma;
    private readonly supabase;
    private readonly authLock;
    private readonly guestClaim;
    private readonly config;
    constructor(prisma: PrismaService, supabase: SupabaseService, authLock: AuthLockService, guestClaim: GuestClaimService, config: ConfigService);
    register(dto: RegisterDto): Promise<{
        user: {
            name: string;
            id: string;
            createdAt: Temporal.Instant;
            updatedAt: Temporal.Instant;
            email: string;
            deletedAt: any;
            failedLoginAttempts: number;
            lastFailedLoginAt: any;
            lockLevel: number;
            lockedUntil: any;
            role: "USER" | "ADMIN";
        };
        accessToken: null;
        refreshToken: null;
        emailConfirmationRequired: boolean;
        message: string;
        guestHistoryLinked?: undefined;
    } | {
        user: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../prisma/contract.js").Contract, "User", "public">;
        accessToken: string | null;
        refreshToken: string | null;
        emailConfirmationRequired: boolean;
        guestHistoryLinked: {
            ordersLinked: number;
            paymentsLinked: number;
            preferencesLinked: number;
        } | null;
        message: string;
    }>;
    verifyEmail(dto: VerifyEmailDto): Promise<{
        user: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../prisma/contract.js").Contract, "User", "public">;
        accessToken: string;
        refreshToken: string;
        expiresAt: number | undefined;
        guestHistoryLinked: {
            ordersLinked: number;
            paymentsLinked: number;
            preferencesLinked: number;
            invoicesLinked: number;
        };
        message: string;
    }>;
    resendVerification(dto: ResendVerificationDto): Promise<{
        success: boolean;
        message: string;
    }>;
    login(dto: LoginDto): Promise<{
        user: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../prisma/contract.js").Contract, "User", "public">;
        accessToken: string;
        refreshToken: string;
        expiresAt: number | undefined;
        guestHistoryLinked: {
            ordersLinked: number;
            paymentsLinked: number;
            preferencesLinked: number;
            invoicesLinked: number;
        };
    }>;
    refresh(dto: RefreshTokenDto): Promise<{
        accessToken: string;
        refreshToken: string;
        expiresAt: number | undefined;
    }>;
    forgotPassword(dto: ForgotPasswordDto): Promise<{
        success: boolean;
        message: string;
    }>;
    resetPassword(dto: ResetPasswordDto): Promise<{
        success: boolean;
        message: string;
    }>;
    changePassword(user: {
        id: string;
        email: string;
        deletedAt?: unknown;
    }, accessToken: string, dto: ChangePasswordDto): Promise<{
        success: boolean;
        message: string;
    }>;
    logout(accessToken: string): Promise<{
        success: boolean;
        message: string;
    }>;
    private isRecoveryToken;
}
