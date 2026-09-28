import { escapeHtml, perfumiaEmailLayout } from './base.template.js';

/**
 * Builds the issued invoice transactional email.
 *
 * @author Malak
 */
export function invoiceCreatedTemplate(input: {
  customerName?: string | null;
  invoiceNumber?: string | null;
  orderNumber?: string | null;
  total?: string | null;
  currency?: string | null;
}) {
  const greeting = input.customerName
    ? `Hello ${escapeHtml(input.customerName)},`
    : 'Hello,';

  const invoiceLine = input.invoiceNumber
    ? `<p><strong>Invoice:</strong> ${escapeHtml(input.invoiceNumber)}</p>`
    : '';

  const orderLine = input.orderNumber
    ? `<p><strong>Order:</strong> ${escapeHtml(input.orderNumber)}</p>`
    : '';

  const amountLine =
    input.total && input.currency
      ? `<p><strong>Total:</strong> ${escapeHtml(input.total)} ${escapeHtml(input.currency)}</p>`
      : '';

  return {
    subject: 'Your PERFUMIA invoice',
    html: perfumiaEmailLayout(
      'Invoice issued',
      `
        <p>${greeting}</p>
        <p>Your PERFUMIA invoice has been issued successfully.</p>
        ${invoiceLine}
        ${orderLine}
        ${amountLine}
      `,
    ),
  };
}
