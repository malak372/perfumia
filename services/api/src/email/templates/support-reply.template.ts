import { escapeHtml, perfumiaEmailLayout } from './base.template.js';

/**
 * Builds the support update transactional email.
 *
 * @author Malak
 */
export function supportReplyTemplate(input: {
  customerName?: string | null;
  message: string;
}) {
  const greeting = input.customerName
    ? `Hello ${escapeHtml(input.customerName)},`
    : 'Hello,';

  return {
    subject: 'Support update — PERFUMIA',
    html: perfumiaEmailLayout(
      'Support update',
      `
        <p>${greeting}</p>
        <p>${escapeHtml(input.message)}</p>
        <p>You can open PERFUMIA to view the full support ticket.</p>
      `,
    ),
  };
}
