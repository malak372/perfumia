import { escapeHtml, perfumiaEmailLayout } from './base.template.js';

/**
 * Builds the completed order transactional email.
 *
 * @author Malak
 */
export function orderCompletedTemplate(input: {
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
    subject: 'Your PERFUMIA gift is ready',
    html: perfumiaEmailLayout(
      'Your gift is ready',
      `
        <p>${greeting}</p>
        <p>Your personalized PERFUMIA gift has completed preparation successfully.</p>
        ${orderLine}
        <p>Thank you for choosing PERFUMIA.</p>
      `,
    ),
  };
}
