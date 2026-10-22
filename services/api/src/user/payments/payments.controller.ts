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

  /** Public browser-only return URL for Stripe Checkout.
   * No Authorization header or guest token is expected in a Stripe redirect.
   * The signed webhook is the ONLY source of final payment confirmation.
   * Kept separate from /user/payments/:id to avoid ambiguous route handling.
   */
  @Public()
  @Get('payments/stripe/return')
  stripeReturn(@Req() req: any, @Res() res: any) {
    const cancelled = req.query?.status === 'cancelled';
    const heading = cancelled ? 'Payment was not completed' : 'Thank you for choosing PERFUMIA';
    const details = cancelled
      ? 'You can return to your order and try again. No payment success has been confirmed.'
      : 'Stripe has returned you to PERFUMIA. We are verifying your payment securely. Your order status will update after confirmation.';
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'");
    return res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PERFUMIA · Payment</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(140deg,#fef9f6,#f1dedf);font-family:system-ui,sans-serif;color:#512d39;padding:24px;box-sizing:border-box}main{max-width:490px;background:#fffdfb;border:1px solid #e8d1d0;border-radius:22px;padding:45px 38px;text-align:center;box-shadow:0 18px 65px #6c3d4921}.brand{font-family:Georgia,serif;letter-spacing:.15em;font-size:23px}h1{font:normal 34px/1.18 Georgia,serif;margin:24px 0 15px}p{line-height:1.7;color:#78626a}small{color:#977e83;display:block;margin-top:22px}</style></head><body><main><div class="brand">PERFUMIA</div><h1>${heading}</h1><p>${details}</p><small>Keep your order number and check its status from PERFUMIA. Please do not submit a second payment until the status is verified.</small></main></body></html>`);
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
