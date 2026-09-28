import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';

import { db } from '../../prisma/db.js';
import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * Database transaction type used for atomic business operations.
 *
 * @author Malak
 */
type DbTransaction = Parameters<
  Parameters<typeof db.transaction>[0]
>[0];

/**
 * Safely converts a database numeric value into a finite JavaScript number.
 *
 * @author Malak
 */
function money(value: unknown): number {
  const parsed =
    Number(value as any);

  return Number.isFinite(parsed)
    ? parsed
    : 0;
}

/**
 * Creates immutable invoice records for paid orders and provides authenticated invoice history and detail queries.
 *
 * @author Malak
 */
@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Returns invoice history owned by the authenticated user.
   */
  async list(userId: string) {
    const invoices =
      await this.prisma.db.orm.public.Invoice
        .include('order')
        .include('payment')
        .where({ userId })
        .orderBy((invoice) =>
          invoice.issuedAt.desc(),
        )
        .all();

    return invoices.map(
      (invoice: any) =>
        this.format(invoice),
    );
  }

  /**
   * Returns one invoice after validating authenticated-user ownership.
   */
  async get(
    userId: string,
    invoiceId: string,
  ) {
    const invoice =
      await this.prisma.db.orm.public.Invoice
        .include('order')
        .include('payment')
        .where({
          id: invoiceId,
          userId,
        })
        .first();

    if (!invoice) {
      throw new NotFoundException(
        'Invoice not found',
      );
    }

    return this.format(invoice);
  }

  /**
   * Creates the immutable invoice for a successfully paid order if one does not already exist.
   */
  async ensureForPaidPaymentInTransaction(
    tx: DbTransaction,
    payment: {
      id: string;
      userId: string | null;
      orderId: string;
      amount: unknown;
      currency: string;
    },
    order: {
      id: string;
      contactEmail: string | null;
    },
  ) {
    const existing =
      await tx.orm.public.Invoice.first({
        orderId: order.id,
      });

    if (existing) {
      return existing;
    }

    return tx.orm.public.Invoice.create({
      invoiceNumber:
        this.invoiceNumber(),
      userId:
        payment.userId ?? null,
      orderId:
        order.id,
      paymentId:
        payment.id,
      contactEmail:
        order.contactEmail ?? null,
      subtotal:
        payment.amount as any,
      total:
        payment.amount as any,
      currency:
        payment.currency,
      status:
        'ISSUED',
    });
  }

  /**
   * Generates a human-readable unique invoice number.
   */
  private invoiceNumber() {
    return `INV-${Date.now()}-${randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;
  }

  /**
   * Formats database invoice values for API responses.
   */
  private format(invoice: any) {
    return {
      ...invoice,
      subtotal:
        money(invoice.subtotal),
      total:
        money(invoice.total),
      payment: invoice.payment
        ? {
            ...invoice.payment,
            amount:
              money(invoice.payment.amount),
          }
        : null,
    };
  }
}
