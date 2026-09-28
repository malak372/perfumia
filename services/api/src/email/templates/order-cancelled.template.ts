import { escapeHtml, perfumiaEmailLayout } from './base.template.js';

/**
 * Builds the cancelled order transactional email.
 *
 * @author Malak
 */
export function orderCancelledTemplate(input: {
  customerName?: string | null;
  orderNumber?: string | null;
  reason?: string | null;
}) {
  const greeting = input.customerName
    ? `Hello ${escapeHtml(input.customerName)},`
    : 'Hello,';

  const orderLine = input.orderNumber
    ? `<p><strong>Order:</strong> ${escapeHtml(input.orderNumber)}</p>`
    : '';

  const reasonLine = input.reason
    ? `<p>${escapeHtml(input.reason)}</p>`
    : '';

  return {
    subject: 'Order cancelled — PERFUMIA',
    html: perfumiaEmailLayout(
      'Order cancelled',
      `
        <p>${greeting}</p>
        <p>Your PERFUMIA order has been cancelled.</p>
        ${orderLine}
        ${reasonLine}
      `,
    ),
  };
}
