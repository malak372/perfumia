import { escapeHtml, perfumiaEmailLayout } from './base.template.js';
export function paymentFailedTemplate(input) {
    const greeting = input.customerName
        ? `Hello ${escapeHtml(input.customerName)},`
        : 'Hello,';
    const orderLine = input.orderNumber
        ? `<p><strong>Order:</strong> ${escapeHtml(input.orderNumber)}</p>`
        : '';
    return {
        subject: 'Payment failed — PERFUMIA',
        html: perfumiaEmailLayout('Payment failed', `
        <p>${greeting}</p>
        <p>We could not complete your payment.</p>
        ${orderLine}
        <p>You can return to PERFUMIA and try the payment again.</p>
      `),
    };
}
//# sourceMappingURL=payment-failed.template.js.map