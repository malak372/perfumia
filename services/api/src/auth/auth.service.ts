import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { EmailService } from '../email/email.service.js';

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

/**
 * Implements authentication, email verification, session management, and password lifecycle logic using Supabase Auth and the application database.
 *
 * @author Malak
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,

    private readonly supabase: SupabaseService,

    private readonly authLock: AuthLockService,

    private readonly guestClaim: GuestClaimService,

    private readonly config: ConfigService,
    private readonly email: EmailService,
  ) {}

  /** Supabase issues the OTP; PERFUMIA sends it through the configured email provider. */
  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const existingProfile = await this.prisma.db.orm.public.User.first({ email });
    if (existingProfile) {
      if (existingProfile.deletedAt) {
        throw new BadRequestException('Unable to register this account');
      }
      const { data } = await this.supabase.adminClient.auth.admin.getUserById(existingProfile.id);
      if (data.user?.email_confirmed_at) {
        throw new ConflictException('Account already exists. Please sign in.');
      }
      // Never overwrite an existing user's password or personal data here.
      await this.sendSignupOtp(email, 'magiclink');
      return {
        user: existingProfile,
        accessToken: null,
        refreshToken: null,
        emailConfirmationRequired: true,
        message: 'Verification code sent.',
      };
    }

    // generateLink does NOT send via Supabase SMTP. It creates the auth account
    // and gives us the OTP to deliver with the configured backend delivery provider.
    const { data, error } = await this.supabase.adminClient.auth.admin.generateLink({
      type: 'signup',
      email,
      password: dto.password,
      options: { data: { name: dto.name } },
    });
    if (error || !data.user || !data.properties?.email_otp) {
      throw new BadRequestException('Could not prepare account verification. Please try again.');
    }

    const profile = await this.prisma.db.orm.public.User.create({
      id: data.user.id,
      email,
      name: dto.name,
      role: 'USER',
    });
    // A delivery failure is returned to the client. The unverified user can
    // request a new OTP via /auth/resend-verification; do not auto-confirm.
    await this.email.sendAuthEmail({
      to: email,
      subject: 'Your PERFUMIA verification code',
      code: data.properties.email_otp,
      purpose: 'signup',
    });
    return {
      user: profile,
      accessToken: null,
      refreshToken: null,
      emailConfirmationRequired: true,
      message: 'Verification code sent.',
    };
  }

  private async sendSignupOtp(email: string, type: 'magiclink') {
    const { data, error } = await this.supabase.adminClient.auth.admin.generateLink({
      type,
      email,
    });
    if (error || !data.properties?.email_otp) {
      throw new ServiceUnavailableException('Unable to generate a verification code right now.');
    }
    await this.email.sendAuthEmail({
      to: email,
      subject: 'Your PERFUMIA verification code',
      code: data.properties.email_otp,
      purpose: 'signup',
    });
  }

  /**
   * Verifies the signup code, confirms the local profile, and claims eligible guest data.
   */
  async verifyEmail(
    dto: VerifyEmailDto,
  ) {
    const email =
      dto.email
        .trim()
        .toLowerCase();

    const client =
      this.supabase.createPublicClient();

    const {
      data,
      error,
    } =
      await client.auth.verifyOtp({
        email,

        token:
          dto.code,

        type:
          'email',
      });

    if (
      error ||
      !data.user ||
      !data.session
    ) {
      throw new BadRequestException(
        'Invalid or expired verification code',
      );
    }

    let profile =
      await this.prisma.db.orm.public.User.first({
        id:
          data.user.id,
      });

    /*
     * Self-healing fallback:
     * normally profile already exists
     * because register() created it.
     */
    if (!profile) {
      const metadataName =
        typeof data.user
          .user_metadata?.[
          'name'
        ] === 'string'
          ? data.user
              .user_metadata[
              'name'
            ]
          : null;

      profile =
        await this.prisma.db.orm.public.User.create({
          id:
            data.user.id,

          email,

          name:
            metadataName,

          role:
            'USER',
        });
    }

    await this.authLock.reset(
      profile.id,
    );

    /*
     * SECURITY:
     *
     * Guest data is claimed ONLY
     * after email ownership is verified.
     */
    const guestHistoryLinked =
      await this.guestClaim
        .claimByVerifiedEmail(
          profile.id,
          email,
        );

    return {
      user:
        profile,

      accessToken:
        data.session
          .access_token,

      refreshToken:
        data.session
          .refresh_token,

      expiresAt:
        data.session
          .expires_at,

      guestHistoryLinked,

      message:
        'Email verified successfully.',
    };
  }

  /** Sends another OTP through the configured NestJS email provider; never Supabase email delivery. */
  async resendVerification(dto: ResendVerificationDto) {
    const email = dto.email.trim().toLowerCase();
    const profile = await this.prisma.db.orm.public.User.first({ email });
    // Do not generate new accounts from resend or disclose account existence.
    if (!profile || profile.deletedAt) {
      return { success: true, message: 'If verification is pending, a new code will be sent.' };
    }
    const { data } = await this.supabase.adminClient.auth.admin.getUserById(profile.id);
    if (data.user?.email_confirmed_at) {
      return { success: true, message: 'If verification is pending, a new code will be sent.' };
    }
    await this.sendSignupOtp(email, 'magiclink');
    return { success: true, message: 'If verification is pending, a new code will be sent.' };
  }

  /**
   * Authenticates credentials while enforcing verification and progressive lock rules.
   */
  async login(
    dto: LoginDto,
  ) {
    const email =
      dto.email
        .trim()
        .toLowerCase();

    const profileBeforeLogin =
      await this.prisma.db.orm.public.User.first({
        email,
      });

    if (
      profileBeforeLogin
        ?.deletedAt
    ) {
      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    /*
     * Check our progressive lock
     * BEFORE asking Supabase to login.
     */
    if (profileBeforeLogin) {
      this.authLock.assertNotLocked(
        profileBeforeLogin,
      );
    }

    const client =
      this.supabase.createPublicClient();

    const {
      data,
      error,
    } =
      await client.auth.signInWithPassword({
        email,
        password:
          dto.password,
      });

    if (error) {
      /*
       * Unverified email is not a
       * wrong-password attempt.
       */
      if (
        error.code ===
        'email_not_confirmed'
      ) {
        throw new ForbiddenException(
          'Email is not verified. Please verify your email first.',
        );
      }

      if (profileBeforeLogin) {
        await this.authLock
          .recordFailure(
            profileBeforeLogin,
          );
      }

      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    if (
      !data.user ||
      !data.session
    ) {
      if (profileBeforeLogin) {
        await this.authLock
          .recordFailure(
            profileBeforeLogin,
          );
      }

      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    let profile =
      await this.prisma.db.orm.public.User.first({
        id:
          data.user.id,
      });

    if (!profile) {
      const metadataName =
        typeof data.user
          .user_metadata?.[
          'name'
        ] === 'string'
          ? data.user
              .user_metadata[
              'name'
            ]
          : null;

      profile =
        await this.prisma.db.orm.public.User.create({
          id:
            data.user.id,

          email,

          name:
            metadataName,

          role:
            'USER',
        });
    }

    if (
      profile.deletedAt
    ) {
      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    /*
     * Successful login resets
     * progressive locking.
     */
    await this.authLock.reset(
      profile.id,
    );

    /*
     * signInWithPassword succeeds only
     * for the confirmed account when
     * Confirm email is enabled.
     *
     * Claiming here also fixes old guest
     * orders for existing users who were
     * created before this feature existed.
     */
    const guestHistoryLinked =
      await this.guestClaim
        .claimByVerifiedEmail(
          profile.id,
          email,
        );

    return {
      user:
        profile,

      accessToken:
        data.session
          .access_token,

      refreshToken:
        data.session
          .refresh_token,

      expiresAt:
        data.session
          .expires_at,

      guestHistoryLinked,
    };
  }

  /**
   * Refreshes a Supabase session from the supplied refresh token.
   */
  async refresh(
    dto: RefreshTokenDto,
  ) {
    const client =
      this.supabase.createPublicClient();

    const {
      data,
      error,
    } =
      await client.auth.refreshSession({
        refresh_token:
          dto.refreshToken,
      });

    if (
      error ||
      !data.session
    ) {
      throw new UnauthorizedException(
        'Invalid refresh token',
      );
    }

    return {
      accessToken:
        data.session
          .access_token,

      refreshToken:
        data.session
          .refresh_token,

      expiresAt:
        data.session
          .expires_at,
    };
  }

  /** Generates a single-use recovery token; backend delivers the email. */
  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const message = 'If an account exists for this email, recovery instructions have been sent.';
    const profile = await this.prisma.db.orm.public.User.first({ email });
    if (!profile || profile.deletedAt) return { success: true, message };

    const { data, error } = await this.supabase.adminClient.auth.admin.generateLink({
      type: 'recovery', email,
    });
    if (error || !data.properties?.hashed_token) {
      throw new ServiceUnavailableException('Password recovery is temporarily unavailable.');
    }
    // The secret stays in the URL fragment: browsers do not send fragments to HTTP servers.
    const base = (this.config.get<string>('PASSWORD_RESET_REDIRECT_URL') ||
      'http://localhost:5173/reset-password').split('#')[0].split('?')[0];
    const resetUrl = `${base}#type=recovery&token_hash=${encodeURIComponent(data.properties.hashed_token)}`;
    await this.email.sendAuthEmail({
      to: email,
      subject: 'Reset your PERFUMIA password',
      purpose: 'recovery',
      resetUrl,
    });
    return { success: true, message };
  }

  /** Consumes a recovery token once before updating the Supabase Auth password. */
  async resetPassword(dto: ResetPasswordDto) {
    const client = this.supabase.createPublicClient();
    const { data, error } = await client.auth.verifyOtp({
      token_hash: dto.tokenHash,
      type: 'recovery',
    });
    if (error || !data.user || !data.session) {
      throw new UnauthorizedException('Invalid or expired recovery link. Request a new one.');
    }
    const profile = await this.prisma.db.orm.public.User.first({ id: data.user.id });
    if (!profile || profile.deletedAt) {
      throw new UnauthorizedException('Invalid recovery link.');
    }
    const update = await this.supabase.adminClient.auth.admin.updateUserById(data.user.id, {
      password: dto.newPassword,
    });
    if (update.error) {
      throw new BadRequestException('Unable to update your password. Request a new reset link.');
    }
    await this.authLock.reset(profile.id);
    // Global sign-out revokes refresh tokens; access tokens expire normally.
    await this.supabase.adminClient.auth.admin.signOut(data.session.access_token, 'global');
    return { success: true, message: 'Password reset. Please sign in again.' };
  }

  /**
   * Verifies the current password before updating the authenticated account password.
   */
  async changePassword(
    user: {
      id: string;
      email: string;
      deletedAt?: unknown;
    },
    accessToken: string,
    dto: ChangePasswordDto,
  ) {
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must be different from the current password',
      );
    }

    const client =
      this.supabase.createPublicClient();

    const { error: verifyError } =
      await client.auth.signInWithPassword({
        email:
          user.email
            .trim()
            .toLowerCase(),
        password:
          dto.currentPassword,
      });

    if (verifyError) {
      throw new UnauthorizedException(
        'Current password is incorrect',
      );
    }

    const { error } =
      await this.supabase.adminClient.auth.admin
        .updateUserById(
          user.id,
          {
            password: dto.newPassword,
          },
        );

    if (error) {
      throw new BadRequestException(
        error.message,
      );
    }

    if (accessToken) {
      await this.supabase.adminClient.auth.admin
        .signOut(
          accessToken,
          'others',
        );
    }

    await this.authLock.reset(user.id);

    return {
      success: true,
      message:
        'Password changed successfully.',
    };
  }

  /**
   * Revokes the supplied authenticated session.
   */
  async logout(
    accessToken: string,
  ) {
    if (!accessToken) {
      throw new UnauthorizedException(
        'Access token is required',
      );
    }

    const { error } =
      await this.supabase.adminClient.auth.admin
        .signOut(
          accessToken,
          'local',
        );

    if (error) {
      throw new UnauthorizedException(
        'Unable to log out this session',
      );
    }

    return {
      success: true,
      message:
        'Logged out successfully.',
    };
  }


}
