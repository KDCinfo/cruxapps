// Picks the site's look before the page paints. It's loaded blocking in <head> (nuxt.config.ts), from the site itself,
// so the content security policy's script-src 'self' allows it and no one sees one look turn into another. It sets
// <html data-layout> (the looks' stylesheets key on it) to the look this device has kept, if any, or else the look of
// the day, and <html data-look-today>, which the look chooser reads. "The day" is the visitor's own calendar date, so
// the look changes at their midnight and holds all day. LOOKS and KEY must match shared/constants/looks.ts
// (tests/unit/looks.test.ts checks, and runs this file).
(() => {
  // Monday's first: with seven, each look owns a day of the week.
  const LOOKS = ['notebook', 'toybox', 'cabinet', 'fieldguide', 'postcards', 'cards', 'almanac'];
  const KEY = 'cruxially-look';
  const root = document.documentElement;

  let kept = null;
  try {
    kept = window.localStorage.getItem(KEY);
  } catch {
    // Storage is blocked (a privacy setting): the look of the day still works.
  }

  const now = new Date();
  const dayNumber = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  // Day 0, 1 January 1970, was a Thursday; three more make the cycle start on a Monday.
  const today = LOOKS[(dayNumber + 3) % LOOKS.length];

  root.setAttribute('data-look-today', today);
  root.setAttribute('data-layout', LOOKS.includes(kept) ? kept : today);
})();
