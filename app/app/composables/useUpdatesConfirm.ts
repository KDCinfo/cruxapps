// The confirm page (/updates/confirm): the confirmation email's link lands here with its token in the fragment, and
// confirming takes a press of the button (POST /api/updates/confirm), never the visit itself, because email scanners
// open links on their own. The page is a static shell: the server renders the button, and once hydrated the browser
// reads the token, or says the link is incomplete. (From Clock of Ages'.)
//
// Like the sign-up form, how it went is one line on the page, announced politely and given focus, since the button
// may go away.

import { CONFIRM_TOKEN_TTL_HOURS } from '#shared/constants/updates';
import { readConfirmAnswer, readConfirmToken, UPDATES_API_PATHS, type ConfirmOutcome } from '#shared/utils/updates-api';
import { COPY } from '~/constants/copy';
import { postForStatus } from '~/utils/api-requests';

const OUTCOME_TEXT: Record<ConfirmOutcome, string> = {
  'confirmed': COPY.updatesConfirm.confirmed,
  'error': COPY.updatesConfirm.error,
  'expired': COPY.updatesConfirm.expired(CONFIRM_TOKEN_TTL_HOURS),
  'invalid': COPY.updatesConfirm.invalid,
  'offline': COPY.updatesConfirm.offline,
  'too-many': COPY.updatesConfirm.tooMany,
  'unavailable': COPY.updatesConfirm.unavailable,
};

// Outcomes that end the page's job: nothing to press again, and for a bad link, a way to start over.
const FINAL: ReadonlySet<ConfirmOutcome> = new Set(['confirmed', 'expired', 'invalid']);

/**
 * Runs the confirm page.
 * @param elements.outcome - The outcome line, which takes focus when it changes.
 * @returns The page's state and the button's handler.
 */
export function useUpdatesConfirm(elements: { outcome: () => HTMLElement | null }) {
  const outcome = ref<ConfirmOutcome | null>(null);
  const confirming = ref(false);
  // False until the page has hydrated and read its token; the button stays disabled until then.
  const ready = ref(false);
  let token: string | null = null;

  const outcomeText = computed(() => (outcome.value ? OUTCOME_TEXT[outcome.value] : ''));
  // The button shows until the page's job is done (and on the server, before the token is read).
  const buttonVisible = computed(() => outcome.value === null || !FINAL.has(outcome.value));
  // A link that can't work: offer a fresh sign-up.
  const startAgainVisible = computed(() => outcome.value === 'expired' || outcome.value === 'invalid');
  // Done: offer the way back to the collection.
  const homeLinkVisible = computed(() => outcome.value === 'confirmed');

  function show(next: ConfirmOutcome): void {
    outcome.value = next;
    nextTick(() => elements.outcome()?.focus());
  }

  // Not onMounted: while a prerendered page hydrates, Nuxt briefly puts its prerendered path (with no fragment) in
  // the address bar, and restores the real address once hydration has finished. Reading any earlier finds no token.
  // (`npm run dev` doesn't prerender, so it can't show this; a build served by `npm run preview` does.)
  onNuxtReady(() => {
    token = readConfirmToken(window.location.hash);
    if (token === null) {
      outcome.value = 'invalid';
    }
    ready.value = true;
  });

  /** Sends the confirmation. Never rejects: every way it can end is a line on the page. */
  async function confirm(): Promise<void> {
    if (confirming.value || token === null) {
      return;
    }
    confirming.value = true;
    outcome.value = null;
    const status = await postForStatus(UPDATES_API_PATHS.confirm, { token });
    confirming.value = false;
    show(readConfirmAnswer(status));
  }

  return { buttonVisible, confirm, confirming, homeLinkVisible, outcome, outcomeText, ready, startAgainVisible };
}
