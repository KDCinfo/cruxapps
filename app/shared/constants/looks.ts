// The site's looks: the same pages and words, each look a stylesheet keyed on <html data-layout>
// (app/assets/css/looks/). public/look.js picks one before a page paints: the one this device has kept, or else the
// look of the day. That script can't import this file (it runs before the app), so it lists the same ids, in the same
// order, and the same storage key; tests/unit/looks.test.ts checks they agree. The cycle starts on a Monday, and
// there are seven looks, so each one owns a day of the week, in this order (Monday's first). Changing a look is its
// stylesheet; adding or reordering one changes which day every later look falls on.

export const LOOK_IDS = ['notebook', 'toybox', 'cabinet', 'fieldguide', 'postcards', 'cards', 'almanac'] as const;

export type LookId = (typeof LOOK_IDS)[number];

/** A visitor's choice: one look kept on this device, or the look of the day. */
export type LookChoice = LookId | 'daily';

// Where this device keeps its chosen look (the browser's localStorage; never sent anywhere).
export const LOOK_STORAGE_KEY = 'cruxially-look';

// The script that sets the look, served from public/.
export const LOOK_SCRIPT_PATH = '/look.js';

// Whether a value (from storage or an attribute) names one of the looks.
export function isLookId(value: unknown): value is LookId {
  return typeof value === 'string' && (LOOK_IDS as readonly string[]).includes(value);
}
