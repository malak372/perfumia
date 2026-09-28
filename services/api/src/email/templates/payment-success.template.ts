import { escapeHtml, perfumiaEmailLayout } from './base.template.js';

/**
 * Builds the successful payment transactional email.
 *
 * @author Malak
 */
export function paymentSuccessTemplate(input: {
  customerName?: string | null;
  orderNumber?: string | null;
  invoiceNumber?: string | null;
  total?: string | null;
  currency?: string | null;
}) {
  const greeting = input.customerName
    ? `Hello ${escapeHtml(input.customerName)},`
    : 'Hello,';

  const orderLine = input.orderNumber
    ? `<p><strong>Order:</strong> ${escapeHtml(input.orderNumber)}</p>`
    : '';

  const invoiceLine = input.invoiceNumber
    ? `<p><strong>Invoice:</strong> ${escapeHtml(input.invoiceNumber)}</p>`
    : '';

  const amountLine =
    input.total && input.currency
      ? `<p><strong>Amount:</strong> ${escapeHtml(input.total)} ${escapeHtml(input.currency)}</p>`
      : '';

  return {
    subject: 'Payment confirmed — PERFUMIA',
    html: perfumiaEmailLayout(
      'Payment confirmed',
      `
        <p>${greeting}</p>
        <p>Your payment was completed successfully.</p>
        ${orderLine}
        ${invoiceLine}
        ${amountLine}
        <p>Your PERFUMIA gift is now queued for preparation.</p>
      `,
    ),
  };
}
