import { AuthService } from './auth.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResendVerificationDto } from './dto/resend-verification.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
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
    changePassword(user: any, req: any, dto: ChangePasswordDto): Promise<{
        success: boolean;
        message: string;
    }>;
    logout(req: any): Promise<{
        success: boolean;
        message: string;
    }>;
    me(user: unknown): unknown;
    private getBearerToken;
}
