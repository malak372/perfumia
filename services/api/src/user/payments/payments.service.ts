import { Temporal } from 'temporal-polyfill';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ConfigService,
} from '@nestjs/config';
import {
  createHmac,
  timingSafeEqual,
} from 'node:crypto';

import { PrismaService } from '../../prisma/prisma.service.js';
import { RealtimeGateway } from '../../realtime/realtime.gateway.js';
import { GuestAccessService } from '../guest/guest-access.service.js';
import { InvoicesService } from '../invoices/invoices.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

/**
 * Safely converts a database numeric value into a finite JavaScript number.
 *
 * @author Malak
 */
function money(value: unknown): number {
  const n =
    Number(value as any);

  return Number.isFinite(n)
    ? n
    : 0;
}

/**
 * Coordinates Stripe payment creation, reconciliation, webhook handling, payment finalization, invoice generation, and guest-payment ownership.
 *
 * @author Malak
 */
@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly guestAccess: GuestAccessService,
    private readonly invoices: InvoicesService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  /**
   * Creates, reuses, or reconciles the Stripe PaymentIntent for an owned order.
   */
  async createPaymentIntent(
    user: any | null,
    orderId: string,
    guestToken?: string,
  ) {
    let order =
      await this.prisma.db.orm.public.Order.first({
        id: orderId,
      });

    if (!order) {
      throw new NotFoundException(
        'Order not found',
      );
    }

    if (order.userId) {
      if (!user || order.userId !== user.id) {
        throw new NotFoundException(
          'Order not found',
        );
      }
    } else {
      await this.guestAccess.assertPreferenceToken(
        order.preferenceId,
        guestToken,
      );

      if (user) {
        order =
          await this.claimGuestOrder(
            order,
            user,
          );
      }
    }

    if (
      ![
        'CREATED',
        'PENDING_PAYMENT',
      ].includes(order.status)
    ) {
      throw new BadRequestException(
        'Order is not awaiting payment',
      );
    }

    const secret =
      this.config.get<string>(
        'STRIPE_SECRET_KEY',
      );

    if (!secret) {
      throw new BadRequestException(
        'Stripe is not configured on the server',
      );
    }

    const existingPayment =
      await this.prisma.db.orm.public.Payment
        .where({
          orderId:
            order.id,
        })
        .where((payment) =>
          payment.status.in([
            'PENDING',
            'PROCESSING',
          ]),
        )
        .orderBy((payment) =>
          payment.createdAt.desc(),
        )
        .first();

    if (
      existingPayment?.stripePaymentIntentId
    ) {
      const stripeIntent =
        await this.retrieveStripeIntent(
          secret,
          existingPayment.stripePaymentIntentId,
        );

      if (!stripeIntent) {
        throw new ServiceUnavailableException(
          'Unable to verify the existing payment. Please try again.',
        );
      }

      if (
        stripeIntent.status ===
        'succeeded'
      ) {
        await this.finalizeSuccessfulPayment(
          existingPayment.id,
          order.id,
          existingPayment.paidAt ??
            Temporal.Now.instant(),
        );

        return {
          paymentId:
            existingPayment.id,
          provider:
            'STRIPE',
          clientSecret:
            stripeIntent.client_secret ?? null,
          amount:
            money(existingPayment.amount),
          currency:
            existingPayment.currency,
          status:
            'PAID',
          reused:
            true,
        };
      }

      if (
        stripeIntent.status ===
        'canceled'
      ) {
        await this.prisma.db.orm.public.Payment
          .where({
            id:
              existingPayment.id,
          })
          .update({
            status:
              'CANCELLED',
          });
      } else if (
        stripeIntent.client_secret
      ) {
        return {
          paymentId:
            existingPayment.id,
          provider:
            'STRIPE',
          clientSecret:
            stripeIntent.client_secret,
          amount:
            money(existingPayment.amount),
          currency:
            existingPayment.currency,
          status:
            existingPayment.status,
          reused:
            true,
        };
      }
    }

    const previousPayments =
      await this.prisma.db.orm.public.Payment
        .where({
          orderId:
            order.id,
        })
        .all();

    const attempt =
      previousPayments.length + 1;

    const amount =
      Math.round(
        money(order.unitPrice) *
          100,
      );

    const form =
      new URLSearchParams();

    form.set(
      'amount',
      String(amount),
    );

    form.set(
      'currency',
      'usd',
    );

    form.set(
      'automatic_payment_methods[enabled]',
      'true',
    );

    form.set(
      'metadata[orderId]',
      order.id,
    );

    form.set(
      'metadata[orderNumber]',
      order.orderNumber,
    );

    const idempotencyKey =
      `perfumia:order:${order.id}:attempt:${attempt}`;

    const response =
      await fetch(
        'https://api.stripe.com/v1/payment_intents',
        {
          method:
            'POST',
          headers: {
            Authorization:
              `Bearer ${secret}`,
            'Content-Type':
              'application/x-www-form-urlencoded',
            'Idempotency-Key':
              idempotencyKey,
          },
          body:
            form,
        },
      );

    const stripe =
      await response.json() as any;

    if (!response.ok) {
      throw new BadRequestException(
        stripe?.error?.message ??
          'Unable to create Stripe PaymentIntent',
      );
    }

    let payment: any;

    try {
      payment =
        await this.prisma.db.orm.public.Payment.create({
          userId:
            user?.id ??
            order.userId ??
            null,
          orderId:
            order.id,
          provider:
            'STRIPE',
          amount:
            order.unitPrice,
          currency:
            'USD',
          status:
            'PENDING',
          stripePaymentIntentId:
            stripe.id,
        });
    } catch (error) {
      const concurrentPayment =
        await this.prisma.db.orm.public.Payment.first({
          stripePaymentIntentId:
            stripe.id,
        });

      if (!concurrentPayment) {
        throw error;
      }

      payment =
        concurrentPayment;
    }

    return {
      paymentId:
        payment.id,
      provider:
        'STRIPE',
      clientSecret:
        stripe.client_secret,
      amount:
        money(payment.amount),
      currency:
        payment.currency,
      status:
        payment.status,
      reused:
        false,
    };
  }

  /**
   * Returns payment history owned by the authenticated user.
   */
  async list(userId: string) {
    const payments =
      await this.prisma.db.orm.public.Payment
        .include('invoice')
        .where({
          userId,
        })
        .orderBy((payment) =>
          payment.createdAt.desc(),
        )
        .all();

    return payments.map(
      (payment: any) => ({
        ...payment,
        amount:
          money(payment.amount),
        invoice:
          payment.invoice
            ? {
                ...payment.invoice,
                subtotal:
                  money(payment.invoice.subtotal),
                total:
                  money(payment.invoice.total),
              }
            : null,
      }),
    );
  }

  /**
   * Returns one payment after validating authenticated-user ownership.
   */
  async get(
    userId: string,
    id: string,
  ) {
    const payment =
      await this.prisma.db.orm.public.Payment
        .include('invoice')
        .where({
          id,
          userId,
        })
        .first();

    if (!payment) {
      throw new NotFoundException(
        'Payment not found',
      );
    }

    return {
      ...payment,
      amount:
        money(payment.amount),
      invoice:
        payment.invoice
          ? {
              ...payment.invoice,
              subtotal:
                money(payment.invoice.subtotal),
              total:
                money(payment.invoice.total),
            }
          : null,
    };
  }

  /**
   * Verifies the Stripe webhook signature against the raw request body.
   */
  verifyStripeSignature(
    rawBody: Buffer,
    signature: string,
  ) {
    const secret =
      this.config.get<string>(
        'STRIPE_WEBHOOK_SECRET',
      );

    if (!secret) {
      throw new BadRequestException(
        'Stripe webhook secret is not configured',
      );
    }

    const parts =
      signature
        .split(',')
        .map(
          (part) =>
            part.split('='),
        );

    const timestamp =
      parts.find(
        ([key]) =>
          key === 't',
      )?.[1];

    const signatures =
      parts
        .filter(
          ([key]) =>
            key === 'v1',
        )
        .map(
          ([, value]) =>
            value,
        )
        .filter(Boolean) as string[];

    if (
      !timestamp ||
      !signatures.length
    ) {
      throw new BadRequestException(
        'Invalid Stripe signature',
      );
    }

    const timestampNumber =
      Number(timestamp);

    const tolerance =
      Number(
        this.config.get<string>(
          'STRIPE_WEBHOOK_TOLERANCE_SECONDS',
          '300',
        ),
      );

    if (
      !Number.isFinite(
        timestampNumber,
      ) ||
      Math.abs(
        Math.floor(
          Date.now() / 1000,
        ) - timestampNumber,
      ) >
        (
          Number.isFinite(tolerance)
            ? tolerance
            : 300
        )
    ) {
      throw new BadRequestException(
        'Stripe signature timestamp is outside the allowed tolerance',
      );
    }

    const payload =
      `${timestamp}.${rawBody.toString('utf8')}`;

    const expected =
      createHmac(
        'sha256',
        secret,
      )
        .update(payload)
        .digest('hex');

    const valid =
      signatures.some(
        (candidate) => {
          if (
            !/^[a-fA-F0-9]{64}$/.test(
              candidate,
            )
          ) {
            return false;
          }

          const a =
            Buffer.from(
              expected,
              'hex',
            );

          const b =
            Buffer.from(
              candidate,
              'hex',
            );

          return (
            a.length ===
              b.length &&
            timingSafeEqual(
              a,
              b,
            )
          );
        },
      );

    if (!valid) {
      throw new BadRequestException(
        'Invalid Stripe signature',
      );
    }
  }

  /**
   * Processes verified Stripe events idempotently and applies relevant payment state changes.
   */
  async handleWebhook(
    event: any,
  ) {
    const eventId =
      event?.id as
        | string
        | undefined;

    const type =
      event?.type as
        | string
        | undefined;

    const object =
      event?.data?.object;

    if (
      !eventId ||
      !type ||
      !object
    ) {
      throw new BadRequestException(
        'Invalid Stripe event',
      );
    }

    const paymentIntentId =
      object.id?.startsWith?.(
        'pi_',
      )
        ? object.id
        : object.payment_intent;

    if (!paymentIntentId) {
      return {
        received:
          true,
        ignored:
          true,
      };
    }

    const payment =
      await this.prisma.db.orm.public.Payment.first({
        stripePaymentIntentId:
          paymentIntentId,
      });

    if (!payment) {
      return {
        received:
          true,
        ignored:
          true,
      };
    }

    let paymentEvent =
      await this.prisma.db.orm.public.PaymentEvent.first({
        providerEventId:
          eventId,
      });

    if (!paymentEvent) {
      try {
        paymentEvent =
          await this.prisma.db.orm.public.PaymentEvent.create({
            paymentId:
              payment.id,
            providerEventId:
              eventId,
            eventType:
              type,
            payload:
              event as any,
            processed:
              false,
          });
      } catch {
        paymentEvent =
          await this.prisma.db.orm.public.PaymentEvent.first({
            providerEventId:
              eventId,
          });
      }
    }

    if (!paymentEvent) {
      throw new BadRequestException(
        'Unable to record Stripe event',
      );
    }

    if (
      paymentEvent.processed
    ) {
      return {
        received:
          true,
        duplicate:
          true,
      };
    }

    const result =
      await this.prisma.db.transaction(async (tx) => {
        const currentEvent =
          await tx.orm.public.PaymentEvent.first({
            id:
              paymentEvent!.id,
          });

        if (
          currentEvent?.processed
        ) {
          return {
            received:
              true,
            duplicate:
              true,
            notification:
              null,
            realtimeOrder:
              null,
          };
        }

        const currentPayment =
          await tx.orm.public.Payment.first({
            id:
              payment.id,
          });

        const order =
          await tx.orm.public.Order.first({
            id:
              payment.orderId,
          });

        if (
          !currentPayment ||
          !order
        ) {
          throw new BadRequestException(
            'Payment order could not be resolved',
          );
        }

        const updates: any = {};
        let status: any =
          currentPayment.status;

        let notification:
          | any
          | null = null;

        let realtimeOrder:
          | any
          | null = null;

        if (
          type ===
          'payment_intent.succeeded'
        ) {
          status =
            'PAID';

          updates.paidAt =
            currentPayment.paidAt ??
            Temporal.Now.instant();

          await tx.orm.public.Payment
            .where({
              id:
                currentPayment.id,
            })
            .update({
              status,
              ...updates,
            });

          const queuedOrder =
            await tx.orm.public.Order
              .where({
                id:
                  order.id,
                status:
                  'PENDING_PAYMENT',
              })
              .update({
                status:
                  'QUEUED',
              });

          await this.invoices.ensureForPaidPaymentInTransaction(
            tx,
            currentPayment,
            order,
          );

          if (
            currentPayment.userId
          ) {
            notification =
              await this.notifications.createInTransaction(
                tx,
                {
                  userId:
                    currentPayment.userId,
                  orderId:
                    order.id,
                  type:
                    'PAYMENT',
                  title:
                    'Payment received',
                  message:
                    `Payment for order ${order.orderNumber} was successful.`,
                  dedupeKey:
                    `payment-paid:${currentPayment.id}`,
                },
              );
          }

          realtimeOrder = {
            orderId:
              order.id,
            userId:
              order.userId,
            payload: {
              orderId:
                order.id,
              orderNumber:
                order.orderNumber,
              status:
                queuedOrder?.status ??
                order.status,
            },
          };
        } else if (
          type ===
          'payment_intent.processing'
        ) {
          status =
            'PROCESSING';

          await tx.orm.public.Payment
            .where({
              id:
                currentPayment.id,
            })
            .update({
              status,
            });
        } else if (
          type ===
          'payment_intent.payment_failed'
        ) {
          status =
            'FAILED';

          updates.failureCode =
            object.last_payment_error
              ?.code ?? null;

          updates.failureMessage =
            object.last_payment_error
              ?.message ?? null;

          await tx.orm.public.Payment
            .where({
              id:
                currentPayment.id,
            })
            .update({
              status,
              ...updates,
            });

          if (
            currentPayment.userId
          ) {
            notification =
              await this.notifications.createInTransaction(
                tx,
                {
                  userId:
                    currentPayment.userId,
                  orderId:
                    order.id,
                  type:
                    'PAYMENT',
                  title:
                    'Payment failed',
                  message:
                    `Payment for order ${order.orderNumber} failed. You can try again.`,
                  dedupeKey:
                    `payment-failed:${eventId}`,
                },
              );
          }
        } else if (
          type ===
          'payment_intent.canceled'
        ) {
          status =
            'CANCELLED';

          await tx.orm.public.Payment
            .where({
              id:
                currentPayment.id,
            })
            .update({
              status,
            });
        } else {
          await tx.orm.public.PaymentEvent
            .where({
              id:
                currentEvent!.id,
            })
            .update({
              processed:
                true,
              processedAt:
                Temporal.Now.instant(),
            });

          return {
            received:
              true,
            ignored:
              true,
            notification:
              null,
            realtimeOrder:
              null,
          };
        }

        await tx.orm.public.PaymentEvent
          .where({
            id:
              currentEvent!.id,
          })
          .update({
            processed:
              true,
            processedAt:
              Temporal.Now.instant(),
          });

        return {
          received:
            true,
          notification,
          realtimeOrder,
        };
      });

    this.notifications.emit(
      result.notification,
    );

    if (
      result.realtimeOrder
    ) {
      this.realtime.emitOrderStatus(
        result.realtimeOrder.orderId,
        result.realtimeOrder.userId,
        result.realtimeOrder.payload,
      );
    }

    return {
      received:
        result.received,
      ...(
        'duplicate' in result &&
        result.duplicate
          ? {
              duplicate:
                true,
            }
          : {}
      ),
      ...(
        'ignored' in result &&
        result.ignored
          ? {
              ignored:
                true,
            }
          : {}
      ),
    };
  }

  /**
   * Atomically marks payment and order state as paid/queued, creates the invoice, and notifies the user.
   */
  private async finalizeSuccessfulPayment(
    paymentId: string,
    orderId: string,
    paidAt: unknown,
  ) {
    const result =
      await this.prisma.db.transaction(async (tx) => {
        const payment =
          await tx.orm.public.Payment.first({
            id:
              paymentId,
          });

        const order =
          await tx.orm.public.Order.first({
            id:
              orderId,
          });

        if (
          !payment ||
          !order
        ) {
          throw new NotFoundException(
            'Payment or order not found',
          );
        }

        const alreadyPaid =
          payment.status ===
          'PAID';

        await tx.orm.public.Payment
          .where({
            id:
              payment.id,
          })
          .update({
            status:
              'PAID',
            paidAt:
              payment.paidAt ??
              paidAt as any,
          });

        const queuedOrder =
          await tx.orm.public.Order
            .where({
              id:
                order.id,
              status:
                'PENDING_PAYMENT',
            })
            .update({
              status:
                'QUEUED',
            });

        await this.invoices.ensureForPaidPaymentInTransaction(
          tx,
          payment,
          order,
        );

        const notification =
          !alreadyPaid &&
          payment.userId
            ? await this.notifications.createInTransaction(
                tx,
                {
                  userId:
                    payment.userId,
                  orderId:
                    order.id,
                  type:
                    'PAYMENT',
                  title:
                    'Payment received',
                  message:
                    `Payment for order ${order.orderNumber} was successful.`,
                  dedupeKey:
                    `payment-paid:${payment.id}`,
                },
              )
            : null;

        return {
          notification,
          order: {
            id:
              order.id,
            userId:
              order.userId,
            orderNumber:
              order.orderNumber,
            status:
              queuedOrder?.status ??
              order.status,
          },
        };
      });

    this.notifications.emit(
      result.notification,
    );

    this.realtime.emitOrderStatus(
      result.order.id,
      result.order.userId,
      {
        orderId:
          result.order.id,
        orderNumber:
          result.order.orderNumber,
        status:
          result.order.status,
      },
    );
  }

  /**
   * Validates guest ownership before allowing payment operations on a guest order.
   */
  private async claimGuestOrder(
    order: any,
    user: any,
  ) {
    return this.prisma.db.transaction(async (tx) => {
      const claimedOrder =
        await tx.orm.public.Order
          .where({
            id:
              order.id,
            userId:
              null,
          })
          .update({
            userId:
              user.id,
            contactEmail:
              user.email ??
              order.contactEmail,
          });

      if (!claimedOrder) {
        const current =
          await tx.orm.public.Order.first({
            id:
              order.id,
          });

        if (
          !current ||
          current.userId !==
            user.id
        ) {
          throw new NotFoundException(
            'Order not found',
          );
        }

        return current;
      }

      await tx.orm.public.GiftPreference
        .where({
          id:
            order.preferenceId,
          userId:
            null,
        })
        .update({
          userId:
            user.id,
          guestTokenHash:
            null,
          guestTokenExpiresAt:
            null,
        });

      await tx.orm.public.Payment
        .where({
          orderId:
            order.id,
          userId:
            null,
        })
        .updateAndCount({
          userId:
            user.id,
        });

      await tx.orm.public.Invoice
        .where({
          orderId:
            order.id,
          userId:
            null,
        })
        .updateAndCount({
          userId:
            user.id,
        });

      return claimedOrder;
    });
  }

  /**
   * Retrieves the current PaymentIntent state directly from Stripe for reconciliation.
   */
  private async retrieveStripeIntent(
    secret: string,
    paymentIntentId: string,
  ) {
    try {
      const response =
        await fetch(
          `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(paymentIntentId)}`,
          {
            headers: {
              Authorization:
                `Bearer ${secret}`,
            },
          },
        );

      if (!response.ok) {
        return null;
      }

      return response.json() as Promise<any>;
    } catch {
      return null;
    }
  }
}
