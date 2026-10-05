import {
  Body,
  Controller,
  Get,
  Post,
  Req,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { RateLimit } from '../common/decorators/rate-limit.decorator.js';

import { AuthService } from './auth.service.js';

import { ChangePasswordDto } from './dto/change-password.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResendVerificationDto } from './dto/resend-verification.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';

/**
 * Provides authentication and account-security endpoints.
 *
 * Responsibilities:
 * - Register users and verify email ownership.
 * - Authenticate users and refresh sessions.
 * - Handle password recovery, password changes, and logout.
 * - Return the currently authenticated user.
 *
 * Base route:
 * /auth
 *
 * @author Malak
 */
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  /**
   * Registers a new user account and starts the email-verification flow.
   *
   * POST /auth/register
   */
  @Public()
  @RateLimit(5, 15 * 60_000)
  @Post('register')
  register(
    @Body()
    dto: RegisterDto,
  ) {
    return this.authService.register(dto);
  }

  /**
   * Verifies the email confirmation code and claims eligible guest data for the verified account.
   *
   * POST /auth/verify-email
   */
  @Public()
  @RateLimit(10, 10 * 60_000)
  @Post('verify-email')
  verifyEmail(
    @Body()
    dto: VerifyEmailDto,
  ) {
    return this.authService.verifyEmail(dto);
  }

  /**
   * Requests a new email-verification code for an unverified account.
   *
   * POST /auth/resend-verification
   */
  @Public()
  @RateLimit(3, 10 * 60_000)
  @Post('resend-verification')
  resendVerification(
    @Body()
    dto: ResendVerificationDto,
  ) {
    return this.authService.resendVerification(dto);
  }

  /**
   * Authenticates a verified user and returns the active session tokens.
   *
   * POST /auth/login
   */
  @Public()
  @RateLimit(10, 60_000)
  @Post('login')
  login(
    @Body()
    dto: LoginDto,
  ) {
    return this.authService.login(dto);
  }

  /**
   * Refreshes an authentication session using a valid refresh token.
   *
   * POST /auth/refresh
   */
  @Public()
  @RateLimit(30, 60_000)
  @Post('refresh')
  refresh(
    @Body()
    dto: RefreshTokenDto,
  ) {
    return this.authService.refresh(dto);
  }

  /**
   * Starts the password-recovery flow for the supplied email address.
   *
   * POST /auth/forgot-password
   */
  @Public()
  @RateLimit(3, 15 * 60_000)
  @Post('forgot-password')
  forgotPassword(
    @Body()
    dto: ForgotPasswordDto,
  ) {
    return this.authService.forgotPassword(dto);
  }

  /**
   * Completes password recovery using the recovery access token.
   *
   * POST /auth/reset-password
   */
  @Public()
  @RateLimit(5, 15 * 60_000)
  @Post('reset-password')
  resetPassword(
    @Body()
    dto: ResetPasswordDto,
  ) {
    return this.authService.resetPassword(dto);
  }

  /**
   * Changes the password of the currently authenticated user.
   *
   * POST /auth/change-password
   */
  @ApiBearerAuth('access-token')
  @RateLimit(5, 15 * 60_000)
  @Post('change-password')
  changePassword(
    @CurrentUser()
    user: any,
    @Req()
    req: any,
    @Body()
    dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(
      user,
      this.getBearerToken(req),
      dto,
    );
  }

  /**
   * Revokes the current authenticated session.
   *
   * POST /auth/logout
   */
  @ApiBearerAuth('access-token')
  @RateLimit(10, 60_000)
  @Post('logout')
  logout(
    @Req()
    req: any,
  ) {
    return this.authService.logout(
      this.getBearerToken(req),
    );
  }

  /**
   * Returns the current authenticated user profile.
   *
   * GET /auth/me
   */
  @ApiBearerAuth('access-token')
  @Get('me')
  me(
    @CurrentUser()
    user: unknown,
  ) {
    return user;
  }

  /**
   * Returns get bearer token for the auth workflow.
   */
  private getBearerToken(req: any) {
    const authorization =
      req.headers?.authorization as string | undefined;

    return authorization?.slice('Bearer '.length) ?? '';
  }
}
