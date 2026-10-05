import { escapeHtml, perfumiaEmailLayout } from './base.template.js';
export function paymentSuccessTemplate(input) {
    const greeting = input.customerName
        ? `Hello ${escapeHtml(input.customerName)},`
        : 'Hello,';
    const orderLine = input.orderNumber
        ? `<p><strong>Order:</strong> ${escapeHtml(input.orderNumber)}</p>`
        : '';
    const invoiceLine = input.invoiceNumber
        ? `<p><strong>Invoice:</strong> ${escapeHtml(input.invoiceNumber)}</p>`
        : '';
    const amountLine = input.total && input.currency
        ? `<p><strong>Amount:</strong> ${escapeHtml(input.total)} ${escapeHtml(input.currency)}</p>`
        : '';
    return {
        subject: 'Payment confirmed — PERFUMIA',
        html: perfumiaEmailLayout('Payment confirmed', `
        <p>${greeting}</p>
        <p>Your payment was completed successfully.</p>
        ${orderLine}
        ${invoiceLine}
        ${amountLine}
        <p>Your PERFUMIA gift is now queued for preparation.</p>
      `),
    };
}
//# sourceMappingURL=payment-success.template.js.map