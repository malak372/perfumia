import { escapeHtml, perfumiaEmailLayout } from './base.template.js';
export function genericNotificationTemplate(input) {
    const greeting = input.customerName
        ? `Hello ${escapeHtml(input.customerName)},`
        : 'Hello,';
    const orderLine = input.orderNumber
        ? `<p><strong>Order:</strong> ${escapeHtml(input.orderNumber)}</p>`
        : '';
    return {
        subject: `${input.title} — PERFUMIA`,
        html: perfumiaEmailLayout(input.title, `
        <p>${greeting}</p>
        <p>${escapeHtml(input.message)}</p>
        ${orderLine}
      `),
    };
}
//# sourceMappingURL=generic-notification.template.js.map