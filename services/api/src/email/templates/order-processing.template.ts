import { escapeHtml, perfumiaEmailLayout } from './base.template.js';

/**
 * Builds the order processing transactional email.
 *
 * @author Malak
 */
export function orderProcessingTemplate(input: {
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
    subject: 'Your PERFUMIA gift is being prepared',
    html: perfumiaEmailLayout(
      'Preparation started',
      `
        <p>${greeting}</p>
        <p>Your personalized PERFUMIA gift is now being prepared.</p>
        ${orderLine}
      `,
    ),
  };
}
