import { escapeHtml, perfumiaEmailLayout } from './base.template.js';
export function supportReplyTemplate(input) {
    const greeting = input.customerName
        ? `Hello ${escapeHtml(input.customerName)},`
        : 'Hello,';
    return {
        subject: 'Support update — PERFUMIA',
        html: perfumiaEmailLayout('Support update', `
        <p>${greeting}</p>
        <p>${escapeHtml(input.message)}</p>
        <p>You can open PERFUMIA to view the full support ticket.</p>
      `),
    };
}
//# sourceMappingURL=support-reply.template.js.map