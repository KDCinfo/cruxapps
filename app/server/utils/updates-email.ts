// The confirmation email: HTML and plain text, from the copy in app/constants/copy.ts. Inline styles are fine here
// (email clients need them; the site's content security policy doesn't apply to an inbox), and it loads nothing: no
// images, no tracking pixel, no web fonts. Every value put into the HTML is escaped. (From Clock of Ages', in this
// site's paper, ink and green.)

import { COPY } from '../../app/constants/copy';
import { CONFIRM_TOKEN_TTL_HOURS } from '../../shared/constants/updates';

/** An email's subject and bodies. */
export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

// The site's own colors (app/assets/css/tokens.css), written out because an email can't read the stylesheet:
// paper behind, ink for words, the muted gray-green for small print, and green for the button and links.
const EMAIL_STYLE = {
  button: '#ffffff',
  font: 'Georgia, \'Times New Roman\', serif',
  green: '#2d5949',
  ink: '#242c29',
  muted: '#62665f',
  paper: '#f4f0e7',
  rule: '#cccbbf',
} as const;

// The five characters HTML gives meaning to.
export function escapeEmailHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * The email a sign-up sends: one button (and the same link written out) to the confirm page.
 * @param confirmUrl - The link, with its token.
 * @param siteUrl - The site's origin, named in the footer as where the request came from.
 * @returns Its subject, HTML and text.
 */
export function confirmationEmail(confirmUrl: string, siteUrl: string): EmailContent {
  const copy = COPY.updatesEmail;
  const site = siteUrl.replace(/^https?:\/\//, '');
  const lines = {
    expiry: copy.expiry(CONFIRM_TOKEN_TTL_HOURS),
    footer: copy.footer(site),
  };
  const link = escapeEmailHtml(confirmUrl);
  const s = EMAIL_STYLE;
  const small = `margin:0 0 14px;font-size:14px;color:${s.muted};`;
  const html = [
    `<!doctype html><html lang="en"><body style="margin:0;padding:0;background:${s.paper};">`,
    `<div style="max-width:520px;margin:0 auto;padding:28px 22px;font-family:${s.font};color:${s.ink};line-height:1.55;">`,
    `<h1 style="font-size:22px;font-weight:normal;margin:0 0 14px;">${escapeEmailHtml(copy.heading)}</h1>`,
    `<p style="margin:0 0 14px;">${escapeEmailHtml(copy.intro)}</p>`,
    `<p style="margin:0 0 20px;"><a href="${link}" style="display:inline-block;background:${s.green};color:${s.button};text-decoration:none;padding:11px 20px;">${escapeEmailHtml(copy.button)}</a></p>`,
    `<p style="${small}">${escapeEmailHtml(lines.expiry)}</p>`,
    `<p style="${small}">${escapeEmailHtml(copy.linkFallback)}<br><a href="${link}" style="color:${s.green};word-break:break-all;">${link}</a></p>`,
    `<p style="${small}">${escapeEmailHtml(copy.notYou)}</p>`,
    `<hr style="border:0;border-top:1px solid ${s.rule};margin:22px 0 14px;">`,
    `<p style="margin:0;font-size:13px;color:${s.muted};">${escapeEmailHtml(lines.footer)}</p>`,
    '</div></body></html>',
  ].join('');
  const text = [
    copy.heading,
    '',
    copy.intro,
    '',
    `${copy.button}:`,
    confirmUrl,
    '',
    lines.expiry,
    copy.notYou,
    '',
    '--',
    lines.footer,
  ].join('\n');
  return { html, subject: copy.subject, text };
}
