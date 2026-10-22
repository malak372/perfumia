import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  Res,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { OptionalAuth } from '../../common/decorators/optional-auth.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../common/enums/role.enum.js';
import { PaymentsService } from './payments.service.js';

/**
 * Provides payment endpoints for users and guests and receives Stripe webhook events.
 *
 * Responsibilities:
 * - Create idempotent Stripe PaymentIntents.
 * - Return user payment history.
 * - Verify and process Stripe webhooks.
 *
 * @author Malak
 */
@ApiTags('User Payments')
@Controller()
export class PaymentsController {
  constructor(
    private readonly service: PaymentsService,
  ) {}

  /**
   * Creates or reuses an idempotent Stripe PaymentIntent for an owned order.
   *
   * POST /user/payments/orders/:orderId/intent
   */
  @OptionalAuth()
  @RateLimit(20, 60_000)
  @Post('user/payments/orders/:orderId/intent')
  createIntent(
    @Req() req: any,
    @Param('orderId')
    orderId: string,
    @Headers('x-guest-token')
    guestToken: string | undefined,
  ) {
    return this.service.createPaymentIntent(
      req.user ?? null,
      orderId,
      guestToken,
    );
  }

  /** Secure Stripe-hosted payment link for KIOSK orders. */
  @OptionalAuth()
  @RateLimit(10, 60_000)
  @Post('user/payments/orders/:orderId/kiosk-checkout')
  kioskCheckout(
    @Req() req: any,
    @Param('orderId') orderId: string,
    @Headers('x-guest-token') guestToken: string | undefined,
  ) {
    return this.service.createKioskCheckout(req.user ?? null, orderId, guestToken);
  }

  /** Stripe-hosted Checkout, available to WEB and KIOSK orders.
   * Payment is confirmed only by the signed webhook, never by redirection.
   */
  @OptionalAuth()
  @RateLimit(10, 60_000)
  @Post('user/payments/orders/:orderId/checkout')
  webCheckout(
    @Req() req: any,
    @Param('orderId') orderId: string,
    @Headers('x-guest-token') guestToken: string | undefined,
  ) {
    return this.service.createKioskCheckout(req.user ?? null, orderId, guestToken);
  }

  @Public()
  @Get('user/payments/kiosk-return')
  kioskReturn(@Res() res: any) {
    // This page is intentionally neutral: the webhook, not the redirect,
    // determines whether the payment succeeded.
    return res.type('html').send('<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PERFUMIA</title><body style="font:18px sans-serif;text-align:center;margin:4rem 1rem"><h1>PERFUMIA</h1><p>Payment confirmation is verified securely. You can return to PERFUMIA; your order will update after processing.</p></body></html>');
  }

  /**
   * Returns payment history owned by the authenticated user.
   *
   * GET /user/payments
   */
  @ApiBearerAuth('access-token')
  @Roles(Role.USER)
  @Get('user/payments')
  list(
    @CurrentUser('id')
    userId: string,
  ) {
    return this.service.list(userId);
  }

  /**
   * Returns details for one payment owned by the authenticated user.
   *
   * GET /user/payments/:id
   */
  @ApiBearerAuth('access-token')
  @Roles(Role.USER)
  @Get('user/payments/:id')
  get(
    @CurrentUser('id')
    userId: string,
    @Param('id')
    id: string,
  ) {
    return this.service.get(userId, id);
  }

  /**
   * Receives, verifies, and processes Stripe webhook events.
   *
   * POST /payments/stripe/webhook
   */
  @Public()
  @Post('payments/stripe/webhook')
  async stripeWebhook(
    @Req() req: any,
    @Headers('stripe-signature')
    signature?: string,
  ) {
    if (!signature || !req.rawBody) {
      throw new BadRequestException(
        'Stripe webhook requires rawBody and signature',
      );
    }

    this.service.verifyStripeSignature(
      req.rawBody,
      signature,
    );

    let event: unknown;

    try {
      event = JSON.parse(
        req.rawBody.toString('utf8'),
      );
    } catch {
      throw new BadRequestException(
        'Invalid Stripe webhook payload',
      );
    }

    return this.service.handleWebhook(event);
  }
}
