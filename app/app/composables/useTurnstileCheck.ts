// One Cloudflare Turnstile widget for a form: loaded once the page has mounted (only when this build has a site key,
// and only on a page whose content security policy allows it: FORM_PAGE_PATHS), rendered explicitly so the form
// owns its lifecycle, and run for each submission. The email sign-up form on /updates uses one. (From Clock of
// Ages'.)
//
// The widget runs its check when asked (`execution: 'execute'`) and only shows itself if the visitor needs to
// interact (`appearance: 'interaction-only'`), inside the container the form gives it. Each token works once, so
// the form resets the widget after every submission, unless the form is going away (a sign-up that's sent hides it,
// and the container with it): then it removes the widget, since Turnstile would otherwise look for it in vain.

import { logDebug } from '#shared/utils/log';
import { loadTurnstile, type TurnstileApi } from '~/utils/turnstile';

/** Where the widget draws itself, and the form's action (the server checks the token carries it). */
export interface TurnstileCheckOptions {
  action: string;
  container: () => HTMLElement | null;
}

/**
 * Runs a form's Turnstile widget. Call it from a component's setup: it registers its own mount and unmount hooks.
 * @param options - The form's action and the widget's container.
 * @returns `token()` for each submission, `reset()` once the token has been used, and `remove()` when the form is
 *   about to go away.
 */
export function useTurnstileCheck(options: TurnstileCheckOptions) {
  const siteKey = useRuntimeConfig().public.turnstileSiteKey;

  let turnstile: TurnstileApi | null = null;
  let widgetId: string | null = null;
  // Settles once the widget is rendered (true) or can't be (false): a submission made while the script is still
  // loading waits for it.
  let widgetReady: Promise<boolean> = Promise.resolve(false);
  // Set while a check runs; the widget's callbacks settle it with a token, or null if it failed.
  let settleCheck: ((token: string | null) => void) | null = null;
  let mounted = false;

  function settle(token: string | null): void {
    settleCheck?.(token);
    settleCheck = null;
  }

  function renderWidget(api: TurnstileApi): void {
    const container = options.container();
    if (!mounted || !container) {
      return;
    }
    turnstile = api;
    widgetId = api.render(container, {
      'action': options.action,
      'appearance': 'interaction-only',
      'callback': (token) => settle(token),
      'error-callback': (code) => {
        logDebug(`Turnstile reported an error (${code}).`);
        settle(null);
        // Handled here, so Turnstile doesn't also throw it to the console.
        return true;
      },
      // A token is used the moment it arrives, so one expiring unused needs nothing.
      'expired-callback': () => {},
      'execution': 'execute',
      'sitekey': siteKey,
      // The paper page is light.
      'theme': 'light',
      'timeout-callback': () => settle(null),
    }) ?? null;
  }

  /**
   * A fresh token for one submission.
   * @returns The token; null if Turnstile couldn't give one (it never loaded, or its check failed); the empty string
   *   when this build has no site key, so the server decides (it answers 503).
   */
  async function token(): Promise<string | null> {
    if (!siteKey) {
      return '';
    }
    const api = (await widgetReady) ? turnstile : null;
    const id = widgetId;
    if (!api || !id) {
      return null;
    }
    return new Promise((resolve) => {
      settleCheck = resolve;
      api.execute(id);
    });
  }

  // Each token works once, so every submission gets a fresh check.
  function reset(): void {
    if (turnstile && widgetId) {
      turnstile.reset(widgetId);
    }
  }

  onMounted(() => {
    mounted = true;
    if (!siteKey) {
      return;
    }
    widgetReady = loadTurnstile().then((api) => {
      renderWidget(api);
      return widgetId !== null;
    }, (error: unknown) => {
      logDebug('Turnstile didn\'t load; the form can\'t be checked.', error);
      return false;
    });
  });

  // Hands the widget back to Turnstile once the form is done with it: the form is about to hide, or the page is going.
  function remove(): void {
    settle(null);
    if (turnstile && widgetId) {
      turnstile.remove(widgetId);
    }
    widgetId = null;
  }

  onBeforeUnmount(() => {
    mounted = false;
    remove();
  });

  return { remove, reset, token };
}
