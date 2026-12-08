// Cloudflare Turnstile in the browser: loads its script once, on the sign-up form's page only (the one page whose
// content security policy allows it), and renders the widget explicitly so the form owns its lifecycle.
// Browser-only: call these from onMounted or an event handler, never in setup. (From the Singing Orrery's.)
//
// The widget runs its check when the form is submitted (`execution: 'execute'`) and only shows itself if the
// visitor needs to interact (`appearance: 'interaction-only'`), so most people see just the field and the button.
// Each token works once, so the form resets the widget after every submission.

import { TURNSTILE } from '#shared/constants/updates';

/** The part of Turnstile's browser API the form uses. */
export interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileRenderOptions): string | undefined;
  execute(widgetId: string): void;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

/** The widget's options (developers.cloudflare.com/turnstile/get-started/client-side-rendering/). */
export interface TurnstileRenderOptions {
  'sitekey': string;
  'action': string;
  'appearance': 'always' | 'execute' | 'interaction-only';
  'execution': 'execute' | 'render';
  'theme': 'auto' | 'dark' | 'light';
  'callback': (token: string) => void;
  // Returning true tells Turnstile the error was handled, so it doesn't also throw it.
  'error-callback': (code: string) => boolean;
  'expired-callback': () => void;
  'timeout-callback': () => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

// One load per page, shared by every caller.
let loading: Promise<TurnstileApi> | null = null;

/**
 * Loads Turnstile's script, once.
 * @returns Its API, once the script has run; rejects if it can't load (blocked, offline, too slow).
 */
export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    const timer = window.setTimeout(() => fail(new Error('Turnstile took too long to load.')), TURNSTILE.timeoutMs);
    function fail(error: Error): void {
      window.clearTimeout(timer);
      script.remove();
      loading = null;
      reject(error);
    }
    script.async = true;
    script.src = TURNSTILE.scriptUrl;
    script.addEventListener('load', () => {
      window.clearTimeout(timer);
      if (window.turnstile) {
        resolve(window.turnstile);
      } else {
        fail(new Error('Turnstile loaded without its API.'));
      }
    });
    script.addEventListener('error', () => fail(new Error('Turnstile couldn\'t load.')));
    document.head.append(script);
  });
  return loading;
}
