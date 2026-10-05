import { escapeHtml, perfumiaEmailLayout } from './base.template.js';

/**
 * Builds a generic transactional email for supported notification events
 * that do not require a specialized template.
 *
 * @author Malak
 */
export function genericNotificationTemplate(input: {
  title: string;
  message: string;
  customerName?: string | null;
  orderNumber?: string | null;
}) {
  const greeting = input.customerName
    ? `Hello ${escapeHtml(input.customerName)},`
    : 'Hello,';

  const orderLine = input.orderNumber
    ? `<p><strong>Order:</strong> ${escapeHtml(input.orderNumber)}</p>`
    : '';

  return {
    subject: `${input.title} — PERFUMIA`,
    html: perfumiaEmailLayout(
      input.title,
      `
        <p>${greeting}</p>
        <p>${escapeHtml(input.message)}</p>
        ${orderLine}
      `,
    ),
  };
}
