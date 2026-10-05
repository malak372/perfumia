var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, ConflictException, ForbiddenException, Injectable, UnauthorizedException, } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AuthLockService } from './auth-lock.service.js';
import { GuestClaimService } from './guest-claim.service.js';
let AuthService = class AuthService {
    prisma;
    supabase;
    authLock;
    guestClaim;
    config;
    constructor(prisma, supabase, authLock, guestClaim, config) {
        this.prisma = prisma;
        this.supabase = supabase;
        this.authLock = authLock;
        this.guestClaim = guestClaim;
        this.config = config;
    }
    async register(dto) {
        const email = dto.email
            .trim()
            .toLowerCase();
        const client = this.supabase.createPublicClient();
        const existingProfile = await this.prisma.db.orm.public.User.first({
            email,
        });
        if (existingProfile) {
            if (existingProfile.deletedAt) {
                throw new BadRequestException('Unable to register this account');
            }
            const { data: existingAuthData, error: existingAuthError, } = await this.supabase.adminClient.auth.admin
                .getUserById(existingProfile.id);
            if (!existingAuthError &&
                existingAuthData.user
                    ?.email_confirmed_at) {
                throw new ConflictException('Account already exists. Please sign in.');
            }
            const { error: resendError, } = await client.auth.resend({
                type: 'signup',
                email,
            });
            if (resendError) {
                throw new BadRequestException(resendError.message);
            }
            await this.prisma.db.orm.public.User
                .where({
                id: existingProfile.id,
            })
                .update({
                name: dto.name,
            });
            return {
                user: {
                    ...existingProfile,
                    name: dto.name,
                },
                accessToken: null,
                refreshToken: null,
                emailConfirmationRequired: true,
                message: 'Verification code sent.',
            };
        }
        const { data, error, } = await client.auth.signUp({
            email,
            password: dto.password,
            options: {
                data: {
                    name: dto.name,
                },
            },
        });
        if (error ||
            !data.user) {
            throw new BadRequestException(error?.message ??
                'Unable to create user');
        }
        const profile = await this.prisma.db.orm.public.User.create({
            id: data.user.id,
            email,
            name: dto.name,
            role: 'USER',
        });
        let guestHistoryLinked = null;
        if (data.session &&
            data.user.email_confirmed_at) {
            guestHistoryLinked =
                await this.guestClaim
                    .claimByVerifiedEmail(profile.id, email);
        }
        return {
            user: profile,
            accessToken: data.session
                ?.access_token ??
                null,
            refreshToken: data.session
                ?.refresh_token ??
                null,
            emailConfirmationRequired: !data.session,
            guestHistoryLinked,
            message: data.session
                ? 'Registration completed.'
                : 'Registration created. Check your email for the verification code.',
        };
    }
    async verifyEmail(dto) {
        const email = dto.email
            .trim()
            .toLowerCase();
        const client = this.supabase.createPublicClient();
        const { data, error, } = await client.auth.verifyOtp({
            email,
            token: dto.code,
            type: 'email',
        });
        if (error ||
            !data.user ||
            !data.session) {
            throw new BadRequestException('Invalid or expired verification code');
        }
        let profile = await this.prisma.db.orm.public.User.first({
            id: data.user.id,
        });
        if (!profile) {
            const metadataName = typeof data.user
                .user_metadata?.['name'] === 'string'
                ? data.user
                    .user_metadata['name']
                : null;
            profile =
                await this.prisma.db.orm.public.User.create({
                    id: data.user.id,
                    email,
                    name: metadataName,
                    role: 'USER',
                });
        }
        await this.authLock.reset(profile.id);
        const guestHistoryLinked = await this.guestClaim
            .claimByVerifiedEmail(profile.id, email);
        return {
            user: profile,
            accessToken: data.session
                .access_token,
            refreshToken: data.session
                .refresh_token,
            expiresAt: data.session
                .expires_at,
            guestHistoryLinked,
            message: 'Email verified successfully.',
        };
    }
    async resendVerification(dto) {
        const email = dto.email
            .trim()
            .toLowerCase();
        const profile = await this.prisma.db.orm.public.User.first({
            email,
        });
        if (profile) {
            const { data, } = await this.supabase.adminClient.auth.admin
                .getUserById(profile.id);
            if (data.user
                ?.email_confirmed_at) {
                throw new BadRequestException('Email is already verified');
            }
        }
        const client = this.supabase.createPublicClient();
        const { error, } = await client.auth.resend({
            type: 'signup',
            email,
        });
        if (error) {
            throw new BadRequestException(error.message);
        }
        return {
            success: true,
            message: 'Verification code sent.',
        };
    }
    async login(dto) {
        const email = dto.email
            .trim()
            .toLowerCase();
        const profileBeforeLogin = await this.prisma.db.orm.public.User.first({
            email,
        });
        if (profileBeforeLogin
            ?.deletedAt) {
            throw new UnauthorizedException('Invalid email or password');
        }
        if (profileBeforeLogin) {
            this.authLock.assertNotLocked(profileBeforeLogin);
        }
        const client = this.supabase.createPublicClient();
        const { data, error, } = await client.auth.signInWithPassword({
            email,
            password: dto.password,
        });
        if (error) {
            if (error.code ===
                'email_not_confirmed') {
                throw new ForbiddenException('Email is not verified. Please verify your email first.');
            }
            if (profileBeforeLogin) {
                await this.authLock
                    .recordFailure(profileBeforeLogin);
            }
            throw new UnauthorizedException('Invalid email or password');
        }
        if (!data.user ||
            !data.session) {
            if (profileBeforeLogin) {
                await this.authLock
                    .recordFailure(profileBeforeLogin);
            }
            throw new UnauthorizedException('Invalid email or password');
        }
        let profile = await this.prisma.db.orm.public.User.first({
            id: data.user.id,
        });
        if (!profile) {
            const metadataName = typeof data.user
                .user_metadata?.['name'] === 'string'
                ? data.user
                    .user_metadata['name']
                : null;
            profile =
                await this.prisma.db.orm.public.User.create({
                    id: data.user.id,
                    email,
                    name: metadataName,
                    role: 'USER',
                });
        }
        if (profile.deletedAt) {
            throw new UnauthorizedException('Invalid email or password');
        }
        await this.authLock.reset(profile.id);
        const guestHistoryLinked = await this.guestClaim
            .claimByVerifiedEmail(profile.id, email);
        return {
            user: profile,
            accessToken: data.session
                .access_token,
            refreshToken: data.session
                .refresh_token,
            expiresAt: data.session
                .expires_at,
            guestHistoryLinked,
        };
    }
    async refresh(dto) {
        const client = this.supabase.createPublicClient();
        const { data, error, } = await client.auth.refreshSession({
            refresh_token: dto.refreshToken,
        });
        if (error ||
            !data.session) {
            throw new UnauthorizedException('Invalid refresh token');
        }
        return {
            accessToken: data.session
                .access_token,
            refreshToken: data.session
                .refresh_token,
            expiresAt: data.session
                .expires_at,
        };
    }
    async forgotPassword(dto) {
        const email = dto.email
            .trim()
            .toLowerCase();
        const client = this.supabase.createPublicClient();
        const redirectTo = this.config.get('PASSWORD_RESET_REDIRECT_URL');
        const { error } = await client.auth.resetPasswordForEmail(email, redirectTo
            ? { redirectTo }
            : {});
        if (error) {
            throw new BadRequestException('Unable to process password reset request');
        }
        return {
            success: true,
            message: 'If an account exists for this email, password reset instructions have been sent.',
        };
    }
    async resetPassword(dto) {
        const authUser = await this.supabase.verifyAccessToken(dto.accessToken);
        if (!this.isRecoveryToken(dto.accessToken)) {
            throw new UnauthorizedException('Invalid or expired recovery session');
        }
        const profile = await this.prisma.db.orm.public.User.first({
            id: authUser.id,
        });
        if (!profile || profile.deletedAt) {
            throw new UnauthorizedException('Invalid or expired recovery session');
        }
        const { error } = await this.supabase.adminClient.auth.admin
            .updateUserById(authUser.id, {
            password: dto.newPassword,
        });
        if (error) {
            throw new BadRequestException(error.message);
        }
        await this.authLock.reset(profile.id);
        await this.supabase.adminClient.auth.admin
            .signOut(dto.accessToken, 'global');
        return {
            success: true,
            message: 'Password reset successfully. Please sign in again.',
        };
    }
    async changePassword(user, accessToken, dto) {
        if (dto.currentPassword === dto.newPassword) {
            throw new BadRequestException('New password must be different from the current password');
        }
        const client = this.supabase.createPublicClient();
        const { error: verifyError } = await client.auth.signInWithPassword({
            email: user.email
                .trim()
                .toLowerCase(),
            password: dto.currentPassword,
        });
        if (verifyError) {
            throw new UnauthorizedException('Current password is incorrect');
        }
        const { error } = await this.supabase.adminClient.auth.admin
            .updateUserById(user.id, {
            password: dto.newPassword,
        });
        if (error) {
            throw new BadRequestException(error.message);
        }
        if (accessToken) {
            await this.supabase.adminClient.auth.admin
                .signOut(accessToken, 'others');
        }
        await this.authLock.reset(user.id);
        return {
            success: true,
            message: 'Password changed successfully.',
        };
    }
    async logout(accessToken) {
        if (!accessToken) {
            throw new UnauthorizedException('Access token is required');
        }
        const { error } = await this.supabase.adminClient.auth.admin
            .signOut(accessToken, 'local');
        if (error) {
            throw new UnauthorizedException('Unable to log out this session');
        }
        return {
            success: true,
            message: 'Logged out successfully.',
        };
    }
    isRecoveryToken(token) {
        try {
            const payloadPart = token.split('.')[1];
            if (!payloadPart) {
                return false;
            }
            const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
            return (payload.amr ?? []).some((method) => method.method === 'recovery');
        }
        catch {
            return false;
        }
    }
};
AuthService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        SupabaseService,
        AuthLockService,
        GuestClaimService,
        ConfigService])
], AuthService);
export { AuthService };
//# sourceMappingURL=auth.service.js.map