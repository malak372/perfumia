import {
  Injectable,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Claims guest-owned PERFUMIA data after a user verifies the same email address.
 *
 * Responsibilities:
 * - Associate eligible guest orders with the verified account.
 * - Associate guest payments, preferences, and invoices with the account.
 * - Preserve ownership continuity when a guest becomes a registered user.
 *
 * @author Malak
 */
@Injectable()
export class GuestClaimService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Associates eligible guest records with a newly verified user account.
   */
  async claimByVerifiedEmail(
    userId: string,
    email: string,
  ) {
    const normalizedEmail =
      email
        .trim()
        .toLowerCase();

    const guestOrders =
      await this.prisma.db.orm.public.Order
        .where({
          userId: null,
          contactEmail:
            normalizedEmail,
        })
        .all();

    if (!guestOrders.length) {
      return {
        ordersLinked: 0,
        paymentsLinked: 0,
        preferencesLinked: 0,
        invoicesLinked: 0,
      };
    }

    const orderIds =
      guestOrders.map(
        (order) =>
          order.id,
      );

    const preferenceIds =
      guestOrders.map(
        (order) =>
          order.preferenceId,
      );

    return this.prisma.db.transaction(async (tx) => {
      const ordersLinked =
        await tx.orm.public.Order
          .where({
            userId:
              null,
            contactEmail:
              normalizedEmail,
          })
          .where((order) =>
            order.id.in(
              orderIds,
            ),
          )
          .updateAndCount({
            userId,
          });

      const preferencesLinked =
        await tx.orm.public.GiftPreference
          .where({
            userId:
              null,
          })
          .where((preference) =>
            preference.id.in(
              preferenceIds,
            ),
          )
          .updateAndCount({
            userId,
            guestTokenHash:
              null,
            guestTokenExpiresAt:
              null,
          });

      const paymentsLinked =
        await tx.orm.public.Payment
          .where({
            userId:
              null,
          })
          .where((payment) =>
            payment.orderId.in(
              orderIds,
            ),
          )
          .updateAndCount({
            userId,
          });

      const invoicesLinked =
        await tx.orm.public.Invoice
          .where({
            userId:
              null,
          })
          .where((invoice) =>
            invoice.orderId.in(
              orderIds,
            ),
          )
          .updateAndCount({
            userId,
          });

      return {
        ordersLinked,
        paymentsLinked,
        preferencesLinked,
        invoicesLinked,
      };
    });
  }
}
