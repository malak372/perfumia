import { escapeHtml, perfumiaEmailLayout } from './base.template.js';
export function orderCancelledTemplate(input) {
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
        html: perfumiaEmailLayout('Order cancelled', `
        <p>${greeting}</p>
        <p>Your PERFUMIA order has been cancelled.</p>
        ${orderLine}
        ${reasonLine}
      `),
    };
}
//# sourceMappingURL=order-cancelled.template.js.map