import {
  Injectable,
  Logger,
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
 * Delivers PERFUMIA transactional emails through the configured SMTP server.
 *
 * Responsibilities:
 * - Initialize Nodemailer with environment-based SMTP configuration.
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
   * Delivers a transactional email for a stored PERFUMIA notification.
   *
   * The method is safe to call in a fire-and-forget manner. SMTP failures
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

      const transporter =
        this.getTransporter();

      const info =
        await transporter.sendMail({
          from: {
            name:
              this.fromName(),
            address:
              this.fromAddress(),
          },
          to:
            context.user.email,
          subject:
            template.subject,
          html:
            template.html,
          text:
            this.toPlainText(
              template.html,
            ),
        });

      return {
        sent: true,
        messageId:
          info.messageId,
      };
    } catch (error) {
      this.logger.error(
        `Transactional email delivery failed for user ${input.userId}`,
        error instanceof Error
          ? error.stack
          : String(error),
      );

      return {
        sent: false,
        reason:
          'smtp_delivery_failed',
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

  /**
   * Creates the SMTP transporter lazily so disabled email delivery does not
   * initialize network configuration unnecessarily.
   */
  private getTransporter() {
    if (this.transporter) {
      return this.transporter;
    }

    this.transporter =
      nodemailer.createTransport({
        host:
          process.env.SMTP_HOST!,
        port:
          Number(
            process.env.SMTP_PORT,
          ),
        secure:
          this.booleanEnv(
            process.env.SMTP_SECURE,
            true,
          ),
        auth: {
          user:
            process.env.SMTP_USER!,
          pass:
            process.env.SMTP_PASSWORD!,
        },
        pool: true,
        maxConnections: 3,
        maxMessages: 100,
      });

    return this.transporter;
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
