/**
 * Escapes untrusted values before inserting them into an HTML email.
 *
 * @author Malak
 */
export function escapeHtml(
  value: string | number | null | undefined,
) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

/**
 * Wraps transactional email content in the shared PERFUMIA email layout.
 *
 * @author Malak
 */
export function perfumiaEmailLayout(
  title: string,
  content: string,
) {
  return `
    <div style="margin:0;padding:32px;background:#f8f5f2;font-family:Arial,sans-serif;color:#222;">
      <div style="max-width:620px;margin:0 auto;background:#fff;border-radius:16px;padding:32px;">
        <div style="text-align:center;margin-bottom:28px;">
          <div style="font-size:24px;font-weight:700;letter-spacing:2px;">PERFUMIA</div>
          <div style="font-size:12px;color:#8a8a8a;margin-top:6px;">Personalized perfume gifting</div>
        </div>

        <h2 style="font-size:22px;margin:0 0 18px;">${escapeHtml(title)}</h2>

        ${content}

        <div style="border-top:1px solid #eee;margin-top:30px;padding-top:18px;font-size:12px;color:#777;">
          This is an automated transactional email from PERFUMIA.
        </div>
      </div>
    </div>
  `;
}
