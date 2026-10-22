import { escapeHtml, perfumiaEmailLayout } from './base.template.js';

/** Customer-facing reply to a Contact Us message (including guest submissions). */
export function contactReplyTemplate(input: {
  customerName: string;
  originalSubject: string;
  originalMessage: string;
  reply: string;
}) {
  // Both the original message and the admin reply are untrusted plain text.
  const paragraphs = (value: string) => escapeHtml(value).replace(/\r\n?|\n/g, '<br />');
  const subject = input.originalSubject.trim().replace(/[\r\n]+/g, ' ').slice(0, 150);
  const greeting = input.customerName.trim() || 'there';
  return {
    subject: `Re: ${subject} — PERFUMIA`,
    html: perfumiaEmailLayout('A personal reply from PERFUMIA', `
      <p style="line-height:1.7">Hello ${escapeHtml(greeting)},</p>
      <p style="line-height:1.7">Thank you for reaching out to PERFUMIA. Our team has replied to your message:</p>
      <div style="margin:20px 0;padding:18px 20px;border-left:4px solid #a2674c;background:#fbf7f5;border-radius:8px;line-height:1.8;white-space:normal">${paragraphs(input.reply)}</div>
      <p style="margin-top:24px;font-size:13px;color:#7d6e71"><strong>About your message:</strong> ${escapeHtml(subject)}</p>
      <div style="padding:12px 16px;border-radius:8px;background:#f7f3f1;color:#6e6266;font-size:13px;line-height:1.7">${paragraphs(input.originalMessage)}</div>
      <p style="line-height:1.7">With care,<br />The PERFUMIA Team</p>
    `),
    text: `Hello ${greeting},\n\nThank you for reaching out to PERFUMIA.\n\nOur reply:\n${input.reply}\n\nYour original message (${subject}):\n${input.originalMessage}\n\nWith care,\nThe PERFUMIA Team`,
  };
}
