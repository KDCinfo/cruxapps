// The shared logger. Use these rather than console.* so debug output is switched on in one place
// (runtimeConfig.public.debugLogging, set by plugins/logging.ts) and errors are reported consistently.

const PREFIX = '[cruxially]';
const settings = { debug: false };

// Turns debug logging on or off for this page (or server isolate).
export function setDebugLogging(enabled: boolean): void {
  settings.debug = enabled;
}

// Debug detail, including expected failures (a refused clipboard). Silent unless debug logging is on.
export function logDebug(message: string, ...details: unknown[]): void {
  if (settings.debug) {
    // `'window' in globalThis` rather than `typeof window`: shared code is typed without the DOM.
    ('window' in globalThis ? console.debug : console.log)(PREFIX, message, ...details);
  }
}

// A real exception: something that shouldn't happen. Always logged, with the error when there is one.
export function logError(message: string, error?: unknown): void {
  console.error(PREFIX, message, ...(error === undefined ? [] : [error]));
}
