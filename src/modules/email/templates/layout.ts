/**
 * Shared transactional email shell (docs/EMAILS.md §4).
 * Table + inline CSS for Resend / major clients. No Next.js imports.
 * Brand colours match assets/tokens.css (ink / accent / paper).
 */
import { escapeHtml } from '../escape-html';

/** Mirrors assets/tokens.css — hex only (email clients ignore CSS variables). */
export const EMAIL_COLORS = {
  ink: '#1F2A44',
  inkSoft: '#3B4766',
  accent: '#E8743B',
  accentHover: '#D4632C',
  paper: '#F6F4EF',
  surface: '#FFFFFF',
  border: '#E3E0D8',
  muted: '#6B7280',
} as const;

/** Planned public origin when no URL hint is available (ADR-003). */
export const EMAIL_DEFAULT_SITE_ORIGIN = 'https://deals.arsalandev.studio';

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export type EmailCta = {
  href: string;
  label: string;
};

export type EmailDetailRow = {
  label: string;
  /** Already escaped / safe HTML (e.g. text or a mailto/link). */
  valueHtml: string;
};

export type WrapTransactionalEmailOptions = {
  /** Inbox preview snippet (hidden in the body). */
  preheader?: string;
  /** Safe HTML fragments for the card body (paragraphs, lists, tables). */
  bodyHtml: string;
  /** Primary action — bulletproof table button + plain URL fallback. */
  cta?: EmailCta;
  /**
   * Absolute URL used only to derive the privacy footer origin
   * (e.g. status or magic-link URL). Falls back to EMAIL_DEFAULT_SITE_ORIGIN.
   */
  siteUrlHint?: string;
};

/** Privacy page URL for the email footer (docs/EMAILS.md §4). */
export function emailPrivacyUrl(siteUrlHint?: string): string {
  const hint = siteUrlHint?.trim();
  if (hint) {
    try {
      return `${new URL(hint).origin}/privacy`;
    } catch {
      // fall through
    }
  }
  return `${EMAIL_DEFAULT_SITE_ORIGIN}/privacy`;
}

export function emailParagraph(safeHtml: string): string {
  return `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:${EMAIL_COLORS.ink};">${safeHtml}</p>`;
}

export function emailMutedParagraph(safeHtml: string): string {
  return `<p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:${EMAIL_COLORS.muted};">${safeHtml}</p>`;
}

/** Numbered questions / lists — items are escaped. */
export function emailOrderedList(items: string[]): string {
  const lis = items
    .map(
      (item) =>
        `<li style="margin:0 0 8px;font-size:16px;line-height:1.5;color:${EMAIL_COLORS.ink};">${escapeHtml(item)}</li>`,
    )
    .join('');
  return `<ol style="margin:0 0 16px;padding-left:24px;">${lis}</ol>`;
}

/** Label / value rows as a single-column-friendly table (mobile-safe). */
export function emailDetailRows(rows: EmailDetailRow[]): string {
  if (rows.length === 0) return '';
  const trs = rows
    .map(
      (row) => `<tr>
  <td style="padding:8px 0;border-bottom:1px solid ${EMAIL_COLORS.border};font-size:13px;line-height:1.4;color:${EMAIL_COLORS.muted};width:34%;vertical-align:top;">${escapeHtml(row.label)}</td>
  <td style="padding:8px 0 8px 12px;border-bottom:1px solid ${EMAIL_COLORS.border};font-size:15px;line-height:1.5;color:${EMAIL_COLORS.ink};vertical-align:top;">${row.valueHtml}</td>
</tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;border-collapse:collapse;">${trs}</table>`;
}

export function emailTextLink(href: string, label?: string): string {
  const safeHref = escapeHtml(href);
  const safeLabel = escapeHtml(label ?? href);
  return `<a href="${safeHref}" style="color:${EMAIL_COLORS.accent};text-decoration:underline;">${safeLabel}</a>`;
}

function emailCtaBlock(cta: EmailCta): string {
  const safeHref = escapeHtml(cta.href);
  const safeLabel = escapeHtml(cta.label);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 16px;">
  <tr>
    <td align="center" bgcolor="${EMAIL_COLORS.accent}" style="border-radius:8px;background-color:${EMAIL_COLORS.accent};">
      <a href="${safeHref}" style="display:inline-block;padding:12px 22px;font-family:${FONT_STACK};font-size:16px;font-weight:600;line-height:1.25;color:${EMAIL_COLORS.surface};text-decoration:none;border-radius:8px;">${safeLabel}</a>
    </td>
  </tr>
</table>
<p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:${EMAIL_COLORS.muted};word-break:break-all;">Or open:<br /><a href="${safeHref}" style="color:${EMAIL_COLORS.accent};text-decoration:underline;">${safeHref}</a></p>`;
}

/**
 * Full HTML document: paper canvas, accent bar, white card, brand header, privacy footer.
 * Fluid width up to 600px for mobile clients.
 */
export function wrapTransactionalEmail(
  options: WrapTransactionalEmailOptions,
): string {
  const privacyUrl = emailPrivacyUrl(options.siteUrlHint);
  const safePrivacyUrl = escapeHtml(privacyUrl);
  const preheader = options.preheader?.trim()
    ? `<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(options.preheader.trim())}</div>`
    : '';
  const ctaHtml = options.cta ? emailCtaBlock(options.cta) : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>Direct Deals</title>
</head>
<body style="margin:0;padding:0;background-color:${EMAIL_COLORS.paper};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
${preheader}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${EMAIL_COLORS.paper};">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;border-collapse:collapse;">
        <tr>
          <td style="height:4px;line-height:4px;font-size:0;background-color:${EMAIL_COLORS.accent};">&nbsp;</td>
        </tr>
        <tr>
          <td style="background-color:${EMAIL_COLORS.surface};padding:28px 24px 24px;border:1px solid ${EMAIL_COLORS.border};border-top:0;border-radius:0 0 10px 10px;">
            <p style="margin:0 0 20px;font-family:${FONT_STACK};font-size:18px;font-weight:700;line-height:1.2;letter-spacing:-0.02em;color:${EMAIL_COLORS.ink};">Direct <span style="color:${EMAIL_COLORS.accent};font-weight:600;">Deals</span></p>
            <div style="font-family:${FONT_STACK};color:${EMAIL_COLORS.ink};">
${options.bodyHtml}
${ctaHtml}
            </div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;border-top:1px solid ${EMAIL_COLORS.border};">
              <tr>
                <td style="padding-top:16px;font-family:${FONT_STACK};font-size:13px;line-height:1.5;color:${EMAIL_COLORS.muted};">
                  Direct Deals<br />
                  <a href="${safePrivacyUrl}" style="color:${EMAIL_COLORS.muted};text-decoration:underline;">Privacy</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}
