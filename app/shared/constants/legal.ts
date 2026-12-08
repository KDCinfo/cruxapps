// What /privacy names: who runs the collection, and when this version took effect. The contact address is
// CONTACT_EMAIL in ./site.ts. Each toy keeps its own terms and privacy page; this site's own privacy section covers
// only what cruxially.com itself does (the email updates, and hosting).
//
// Changing the page later: edit it, say on the page what changed, and set a new effectiveDate (the page promises
// that).

import { OPERATOR } from './site';

export const LEGAL = {
  operator: OPERATOR.name,
  // YYYY-MM-DD; the page writes it out (formatCalendarDate in shared/utils/time.ts). This version adds the pinned
  // look kept in the browser (proposed; set it to the day the redesign goes live).
  effectiveDate: '2026-11-28',
} as const;

// The outside services this site uses, linked from the privacy page where it names them.
export const PRIVACY_URLS = {
  cloudflare: 'https://www.cloudflare.com/privacypolicy/',
  resend: 'https://resend.com/legal/privacy-policy',
  turnstile: 'https://www.cloudflare.com/turnstile-privacy-policy/',
} as const;
