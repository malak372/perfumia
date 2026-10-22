import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import * as nodemailer from 'nodemailer';
import type {
  Transporter,
} from 'nodemailer';

import { PrismaService } from '../prisma/prisma.service.js';

import { genericNotificationTemplate } from './templates/generic-notification.template.js';
import { orderCancelledTemplate } from './templates/order-cancelled.template.js';
import { orderCompletedTemplate } from './templates/order-completed.template.js';
import { orderProcessingTemplate } from './templates/order-processing.template.js';
import { paymentFailedTemplate } from './templates/payment-failed.template.js';
import { paymentSuccessTemplate } from './templates/payment-success.template.js';
import { supportReplyTemplate } from './templates/support-reply.template.js';
import { contactReplyTemplate } from './templates/contact-reply.template.js';

/**
 * Notification categories accepted by transactional email delivery.
 *
 * @author Malak
 */
type EmailNotificationType =
  | 'ORDER'
  | 'PAYMENT'
  | 'SUPPORT'
  | 'SYSTEM'
  | 'PROMOTION';

/**
 * Input used to deliver a transactional email for an existing notification.
 *
 * @author Malak
 */
type TransactionalNotificationEmailInput = {
  userId: string;
  orderId?: string | null;
  type: EmailNotificationType | string;
  title: string;
  message: string;
};

/**
 * Delivers PERFUMIA transactional emails through Gmail API (HTTPS) or SMTP.
 *
 * Responsibilities:
 * - Use Gmail API HTTPS with OAuth2 on Railway Hobby, SMTP optionally locally.
 * - Respect global and category-specific user email preferences.
 * - Resolve recipient and order/invoice context from the database.
 * - Render a suitable transactional email template.
 * - Keep email provider failures isolated from business transactions.
 *
 * @author Malak
 */
@Injectable()
export class EmailService {
  private readonly logger =
    new Logger(EmailService.name);

  private transporter:
    | Transporter
    | null = null;

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Security emails MUST go out even when marketing/notification emails are
   * disabled or the user has opted out. Never log secrets or raw OTP values.
   */
  async sendAuthEmail(input: {
    to: string;
    subject: string;
    purpose: 'signup' | 'recovery';
    code?: string;
    resetUrl?: string;
  }): Promise<void> {
    // Validate the selected provider without requiring SMTP credentials for Gmail API.
    this.ensureEmailConfiguration();
    const escape = (value: string) => value.replace(/[&<>"']/g, char =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] || char);
    const otp = input.purpose === 'signup' ? input.code : undefined;
    if (input.purpose === 'signup' && (!otp || !/^\d{6,10}$/.test(otp))) {
      throw new ServiceUnavailableException('Unable to prepare your verification email.');
    }
    if (input.purpose === 'recovery' && !input.resetUrl) {
      throw new ServiceUnavailableException('Unable to prepare the recovery email.');
    }
    const content = input.purpose === 'signup'
      ? `<p>Welcome to PERFUMIA. Your email confirmation code is:</p>
         <p style="font-size:32px;letter-spacing:7px;font-weight:bold;color:#904860">${escape(otp!)}</p>
         <p>Enter this code on the verification screen. Do not share it with anyone.</p>`
      : `<p>We received a request to reset your PERFUMIA password.</p>
         <p><a href="${escape(input.resetUrl!)}" style="display:inline-block;background:#904860;color:white;padding:13px 22px;border-radius:9px;text-decoration:none">Reset my password</a></p>
         <p>If you did not request this, you can ignore this message.</p>`;
    const html = `<!DOCTYPE html><html><body style="margin:0;background:#faf4f1;padding:30px;font-family:Arial,sans-serif;color:#392a30">
      <main style="max-width:520px;margin:auto;background:#fff;border:1px solid #ecdcd5;border-radius:18px;padding:30px">
      <h1 style="font-family:Georgia,serif;color:#a46c5a;letter-spacing:4px">PERFUMIA</h1>
      <h2 style="font-family:Georgia,serif;font-size:27px">${input.purpose === 'signup' ? 'A little note for you' : 'A fresh beginning'}</h2>
      ${content}<p style="color:#8d8081;font-size:12px;margin-top:32px">Thoughtfully yours · PERFUMIA</p></main></body></html>`;
    const text = input.purpose === 'signup'
      ? `PERFUMIA verification code: ${otp}\nDo not share this code.`
      : `Reset your PERFUMIA password: ${input.resetUrl}\nIf you did not request this, ignore this email.`;
    try {
      await this.deliverEmail({
        to: input.to, subject: input.subject, html, text,
      });
    } catch (error) {
      // Log safe provider status only; never log a verification code, secret or email address.
      this.logger.error(
        `Authentication email delivery failed (${input.purpose}): ${this.deliveryErrorSummary(error)}`,
      );
      throw new ServiceUnavailableException('Unable to send email right now. Please try again later.');
    }
  }

  /**
   * Sends an admin's Contact Us response directly to the address submitted with
   * the message. Guests have no user notification record, so do not use
   * sendNotification() (which requires a registered userId).
   *
   * A successful return means the provider accepted the message for delivery,
   * not that the recipient has opened it or it reached their inbox.
   */
  async sendContactReply(input: {
    to: string;
    customerName: string;
    originalSubject: string;
    originalMessage: string;
    reply: string;
  }): Promise<{ messageId: string }> {
    if (!this.isEnabled()) {
      throw new ServiceUnavailableException(
        'Contact reply email is disabled. Enable TRANSACTIONAL_EMAIL_ENABLED on the API server.',
      );
    }
    const template = contactReplyTemplate(input);
    try {
      return await this.deliverEmail({
        to: input.to,
        subject: template.subject,
        html: template.html,
        text: template.text,
      });
    } catch (error) {
      // Do not log addresses, reply text, email credentials or provider bodies.
      this.logger.error(
        `Contact reply email delivery failed: ${this.deliveryErrorSummary(error)}`,
      );
      throw new ServiceUnavailableException(
        'Email could not be sent. Please check the email provider settings and retry.',
      );
    }
  }

  /**
   * Delivers a transactional email for a stored PERFUMIA notification.
   *
   * The method is safe to call in a fire-and-forget manner. Delivery failures
   * are logged and returned as a failed result instead of throwing into the
   * business workflow that produced the notification.
   */
  async sendNotification(
    input: TransactionalNotificationEmailInput,
  ) {
    if (!this.isEnabled()) {
      return {
        sent: false,
        reason:
          'transactional_email_disabled',
      };
    }

    try {
      const context =
        await this.loadContext(input);

      if (!context.user?.email) {
        return {
          sent: false,
          reason:
            'recipient_email_missing',
        };
      }

      const allowed =
        this.emailAllowed(
          context.settings,
          input.type,
        );

      if (!allowed) {
        return {
          sent: false,
          reason:
            'user_email_preference_disabled',
        };
      }

      const template =
        this.templateFor(
          input,
          context,
        );

      const info = await this.deliverEmail({
        to: context.user.email,
        subject: template.subject,
        html: template.html,
        text: this.toPlainText(template.html),
      });

      return {
        sent: true,
        messageId: info.messageId,
      };
    } catch (error) {
      this.logger.error(
        `Transactional email delivery failed: ${this.deliveryErrorSummary(error)}`,
      );

      return {
        sent: false,
        reason:
          'email_delivery_failed',
      };
    }
  }

  /**
   * Loads the user, notification settings, order, and invoice context needed
   * to render a transactional email.
   */
  private async loadContext(
    input: TransactionalNotificationEmailInput,
  ) {
    const [
      user,
      settings,
      order,
    ] = await Promise.all([
      this.prisma.db.orm.public.User.first({
        id:
          input.userId,
        deletedAt:
          null,
      }),
      this.prisma.db.orm.public.UserSettings.first({
        userId:
          input.userId,
      }),
      input.orderId
        ? this.prisma.db.orm.public.Order
            .include('invoice')
            .where({
              id:
                input.orderId,
            })
            .first()
        : Promise.resolve(null),
    ]);

    return {
      user,
      settings,
      order,
    };
  }

  /**
   * Selects the correct email template for the notification event.
   */
  private templateFor(
    input: TransactionalNotificationEmailInput,
    context: {
      user: any;
      settings: any;
      order: any;
    },
  ) {
    const title =
      input.title
        .trim()
        .toLowerCase();

    const common = {
      customerName:
        context.user?.name ??
        null,
      orderNumber:
        context.order?.orderNumber ??
        null,
    };

    if (
      input.type === 'PAYMENT' &&
      title.includes('received')
    ) {
      return paymentSuccessTemplate({
        ...common,
        invoiceNumber:
          context.order?.invoice
            ?.invoiceNumber ??
          null,
        total:
          context.order?.invoice
            ?.total != null
            ? String(
                context.order.invoice.total,
              )
            : context.order?.unitPrice != null
              ? String(
                  context.order.unitPrice,
                )
              : null,
        currency:
          context.order?.invoice
            ?.currency ??
          'USD',
      });
    }

    if (
      input.type === 'PAYMENT' &&
      title.includes('failed')
    ) {
      return paymentFailedTemplate(
        common,
      );
    }

    if (
      input.type === 'ORDER' &&
      title.includes(
        'processing started',
      )
    ) {
      return orderProcessingTemplate(
        common,
      );
    }

    if (
      input.type === 'ORDER' &&
      (
        title.includes('gift ready') ||
        title.includes('completed')
      )
    ) {
      return orderCompletedTemplate(
        common,
      );
    }

    if (
      input.type === 'ORDER' &&
      (
        title.includes('cancelled') ||
        title.includes('expired')
      )
    ) {
      return orderCancelledTemplate({
        ...common,
        reason:
          input.message,
      });
    }

    if (
      input.type === 'SUPPORT'
    ) {
      return supportReplyTemplate({
        customerName:
          common.customerName,
        message:
          input.message,
      });
    }

    return genericNotificationTemplate({
      title:
        input.title,
      message:
        input.message,
      customerName:
        common.customerName,
      orderNumber:
        common.orderNumber,
    });
  }

  /**
   * Checks global and category-specific user email preferences.
   */
  private emailAllowed(
    settings: any,
    type: string,
  ) {
    if (
      settings &&
      !settings.emailNotifications
    ) {
      return false;
    }

    if (!settings) {
      return type !== 'PROMOTION';
    }

    if (type === 'ORDER') {
      return settings.orderUpdates;
    }

    if (type === 'PAYMENT') {
      return settings.paymentUpdates;
    }

    if (type === 'SUPPORT') {
      return settings.supportUpdates;
    }

    if (type === 'PROMOTION') {
      return settings.marketingNotifications;
    }

    return true;
  }

  /** Explicit provider selection: never silently use SMTP on Railway Hobby. */
  private emailProvider(): 'gmail_api' | 'smtp' {
    const provider = (process.env.EMAIL_PROVIDER || 'smtp').trim().toLowerCase();
    if (provider !== 'gmail_api' && provider !== 'smtp') {
      throw new ServiceUnavailableException('Unsupported email provider.');
    }
    return provider;
  }

  private ensureEmailConfiguration(): void {
    if (!this.fromAddress()) {
      throw new ServiceUnavailableException('Email sender is not configured.');
    }
    if (this.emailProvider() === 'gmail_api') {
      for (const key of ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN']) {
        if (!(process.env[key] || '').trim()) {
          throw new ServiceUnavailableException('Gmail API OAuth credentials are incomplete.');
        }
      }
      const owner = (process.env.GMAIL_SENDER_EMAIL || '').trim().toLowerCase();
      if (!owner || owner !== this.fromAddress().trim().toLowerCase()) {
        throw new ServiceUnavailableException('Gmail sender must match EMAIL_FROM_ADDRESS.');
      }
    } else if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
      throw new ServiceUnavailableException('SMTP delivery is not configured.');
    }
  }

  private async deliverEmail(input: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<{ messageId: string }> {
    this.ensureEmailConfiguration();
    if (this.emailProvider() === 'gmail_api') {
      return this.sendViaGmailApi(input);
    }
    const info = await this.getTransporter().sendMail({
      from: { name: this.fromName(), address: this.fromAddress() },
      ...input,
    });
    return { messageId: info.messageId || '' };
  }

  /**
   * Gmail API uses the narrow gmail.send scope and HTTPS, not SMTP ports.
   * Build an RFC 5322/MIME message via Nodemailer stream transport, then POST
   * the base64url raw message to users.messages.send over HTTPS.
   * Never log access tokens, refresh tokens, raw messages, or provider bodies.
   */
  private async sendViaGmailApi(input: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<{ messageId: string }> {
    const form = new URLSearchParams({
      client_id: process.env.GMAIL_CLIENT_ID!.trim(),
      client_secret: process.env.GMAIL_CLIENT_SECRET!.trim(),
      refresh_token: process.env.GMAIL_REFRESH_TOKEN!.trim(),
      grant_type: 'refresh_token',
    });
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(15_000),
    });
    if (!tokenResponse.ok) {
      throw new Error(`GMAIL_TOKEN_HTTP_${tokenResponse.status}`);
    }
    const token = await tokenResponse.json() as { access_token?: unknown };
    if (typeof token.access_token !== 'string' || !token.access_token) {
      throw new Error('GMAIL_TOKEN_MISSING');
    }

    // MIME encoding by Nodemailer handles UTF-8 and prevents header injection.
    const mime = await nodemailer.createTransport({
      streamTransport: true,
      buffer: true,
      newline: 'unix',
    }).sendMail({
      from: { name: this.fromName(), address: this.fromAddress() },
      ...input,
    });
    const message = (mime as unknown as { message?: Buffer | string }).message;
    if (!message || !(typeof message === 'string' || Buffer.isBuffer(message))) {
      throw new Error('GMAIL_MIME_INVALID');
    }
    const raw = Buffer.from(message).toString('base64url');
    const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`GMAIL_SEND_HTTP_${response.status}`);
    }
    const result = await response.json() as { id?: unknown };
    if (typeof result.id !== 'string' || !result.id) {
      throw new Error('GMAIL_MESSAGE_ID_MISSING');
    }
    return { messageId: result.id };
  }

  private deliveryErrorSummary(error: unknown): string {
    if (this.emailProvider() === 'gmail_api') {
      if (error instanceof Error && /^GMAIL_(TOKEN_HTTP_\d{3}|SEND_HTTP_\d{3}|TOKEN_MISSING|MIME_INVALID|MESSAGE_ID_MISSING)$/.test(error.message)) {
        return error.message;
      }
      return 'GMAIL_HTTPS_REQUEST_FAILED';
    }
    return this.smtpErrorSummary(error);
  }

  /**
   * Creates the SMTP transporter lazily so disabled email delivery does not
   * initialize network configuration unnecessarily.
   */
  private getTransporter() {
    if (this.transporter) {
      return this.transporter;
    }

    const host = (process.env.SMTP_HOST ?? '').trim();
    const secure = this.booleanEnv(process.env.SMTP_SECURE, true);
    const port = Number(process.env.SMTP_PORT || (secure ? 465 : 587));
    if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new ServiceUnavailableException('SMTP host or port is invalid.');
    }
    if ((port === 465 && !secure) || (port === 587 && secure)) {
      throw new ServiceUnavailableException(
        'SMTP_SECURE must be true for port 465 and false for port 587.',
      );
    }

    // Google issues App Passwords in groups of four characters. Remove display
    // spaces ONLY for Gmail; other SMTP providers can have spaces in secrets.
    const pass = host.toLowerCase() === 'smtp.gmail.com'
      ? (process.env.SMTP_PASSWORD ?? '').replace(/\s+/g, '')
      : process.env.SMTP_PASSWORD!;
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      requireTLS: port === 587,
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 30_000,
      auth: { user: (process.env.SMTP_USER ?? '').trim(), pass },
      pool: true,
      maxConnections: 3,
      maxMessages: 100,
    });

    return this.transporter;
  }

  /**
   * Helpful server-side SMTP diagnostics without ever logging email content,
   * recipient addresses, passwords, OAuth tokens, or raw SMTP responses.
   */
  private smtpErrorSummary(error: unknown): string {
    const e = error as {
      code?: string;
      command?: string;
      responseCode?: number;
      errno?: number;
    } | null;
    const code = typeof e?.code === 'string' ? e.code : 'UNKNOWN';
    const command = typeof e?.command === 'string' ? e.command : 'unknown';
    const status = typeof e?.responseCode === 'number' ? String(e.responseCode) : 'unknown';
    const host = (process.env.SMTP_HOST || 'unset').trim();
    const port = process.env.SMTP_PORT || (this.booleanEnv(process.env.SMTP_SECURE, true) ? '465' : '587');
    const meaning = code === 'EAUTH' || status === '535' || status === '534'
      ? 'SMTP authentication rejected: check username and app password'
      : code === 'ECONNECTION' || code === 'ETIMEDOUT' || code === 'ESOCKET'
        ? 'Cannot connect to SMTP server: check host/port/TLS, internet, and firewall'
        : code === 'EDNS' || code === 'ENOTFOUND'
          ? 'Cannot resolve SMTP hostname: check DNS and SMTP_HOST'
          : status === '550' || status === '553'
            ? 'Sender/recipient or domain rejected: check verified sender and provider policy'
            : 'Run npm run smtp:check (or node scripts/check-smtp.cjs) for connection diagnostics';
    return `code=${code}, smtpCommand=${command}, responseCode=${status}, host=${host}, port=${port}; ${meaning}`;
  }

  /**
   * Returns whether transactional email delivery is enabled.
   */
  private isEnabled() {
    return this.booleanEnv(
      process.env
        .TRANSACTIONAL_EMAIL_ENABLED,
      false,
    );
  }

  /**
   * Returns the configured sender display name.
   */
  private fromName() {
    return (
      process.env.EMAIL_FROM_NAME ??
      'PERFUMIA'
    );
  }

  /**
   * Returns the configured sender email address.
   */
  private fromAddress() {
    return (
      process.env.EMAIL_FROM_ADDRESS ??
      process.env.SMTP_USER ??
      ''
    );
  }

  /**
   * Parses an environment boolean.
   */
  private booleanEnv(
    value: string | undefined,
    fallback: boolean,
  ) {
    if (!value) {
      return fallback;
    }

    return [
      'true',
      '1',
      'yes',
    ].includes(
      value
        .trim()
        .toLowerCase(),
    );
  }

  /**
   * Produces a basic plain-text fallback from the HTML email body.
   */
  private toPlainText(
    html: string,
  ) {
    return html
      .replace(
        /<style[\s\S]*?<\/style>/gi,
        '',
      )
      .replace(
        /<[^>]+>/g,
        ' ',
      )
      .replace(
        /\s+/g,
        ' ',
      )
      .trim();
  }
}
