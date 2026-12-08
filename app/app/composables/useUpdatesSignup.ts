// The email sign-up form on /updates: the address, Turnstile's check, and POST /api/updates/subscribe. The form
// renders on the server like the rest of the page; Turnstile loads once it's mounted, and only when this build has a
// site key (composables/useTurnstileCheck.ts). Without one the form still submits (with no token), and the server
// answers that updates aren't available, which is what an environment without the secrets says. (From Clock of
// Ages'.)
//
// What the form says, and where: a problem with the address sits under the field, tied to it, and takes focus
// there; how a submission went is one line under the button, announced politely. Once the email is on its way the
// form gives way to that line, and focus moves to it so it isn't lost with the button. These stay on the page
// because they belong to the form: a field's error must stay beside its field until it's fixed.

import { CONFIRM_TOKEN_TTL_HOURS, TURNSTILE } from '#shared/constants/updates';
import { emailAddressSchema, readSubscribeAnswer, UPDATES_API_PATHS, type SubscribeOutcome } from '#shared/utils/updates-api';
import { COPY } from '~/constants/copy';
import { postForStatus } from '~/utils/api-requests';

/** The parts of the form the composable focuses or fills. */
export interface UpdatesSignupElements {
  field: () => HTMLInputElement | null;
  outcome: () => HTMLElement | null;
  widget: () => HTMLElement | null;
}

/** Where a submission stands: still typing, Turnstile checking, the request on its way. */
export type SignupStage = 'checking' | 'idle' | 'sending';

/** What the form can end up saying: the server's answer, or that Turnstile couldn't run. */
export type SignupOutcome = Exclude<SubscribeOutcome, 'invalid-email'> | 'check-failed';

const OUTCOME_TEXT: Record<SignupOutcome, string> = {
  'check-failed': COPY.updatesForm.checkFailed,
  'error': COPY.updatesForm.error,
  'not-verified': COPY.updatesForm.notVerified,
  'offline': COPY.updatesForm.offline,
  'sent': COPY.updatesForm.sent(CONFIRM_TOKEN_TTL_HOURS),
  'too-many': COPY.updatesForm.tooMany,
  'unavailable': COPY.updatesForm.unavailable,
};

/**
 * Runs the sign-up form.
 * @param elements - The field, the outcome line and the widget's container.
 * @returns The form's state and its submit handler.
 */
export function useUpdatesSignup(elements: UpdatesSignupElements) {
  const email = ref('');
  // False until the page has hydrated: the button stays disabled until then, so a press (or Enter) can't make the
  // browser submit the form by itself before the app can.
  const ready = ref(false);
  const fieldError = ref<string | null>(null);
  const stage = ref<SignupStage>('idle');
  const outcome = ref<SignupOutcome | null>(null);

  const busy = computed(() => stage.value !== 'idle');
  const sent = computed(() => outcome.value === 'sent');
  const outcomeText = computed(() => (outcome.value ? OUTCOME_TEXT[outcome.value] : ''));
  const submitLabel = computed(() => {
    if (stage.value === 'checking') {
      return COPY.updatesForm.checking;
    }
    return stage.value === 'sending' ? COPY.updatesForm.sending : COPY.updatesForm.submit;
  });

  // Turnstile's widget, run for each submission (composables/useTurnstileCheck.ts).
  const turnstile = useTurnstileCheck({ action: TURNSTILE.action, container: elements.widget });

  onMounted(() => {
    ready.value = true;
  });

  function showFieldError(text: string): void {
    fieldError.value = text;
    nextTick(() => elements.field()?.focus());
  }

  /**
   * Checks the address, runs Turnstile, and sends the sign-up. Never rejects: every way it can end is a message on
   * the form.
   */
  async function submit(): Promise<void> {
    if (busy.value || sent.value) {
      return;
    }
    outcome.value = null;
    const address = emailAddressSchema.safeParse(email.value);
    if (!address.success) {
      showFieldError(email.value.trim() === '' ? COPY.updatesForm.emailMissing : COPY.updatesForm.emailInvalid);
      return;
    }
    fieldError.value = null;
    stage.value = 'checking';
    const token = await turnstile.token();
    if (token === null) {
      turnstile.reset();
      stage.value = 'idle';
      outcome.value = 'check-failed';
      return;
    }
    stage.value = 'sending';
    const answer = readSubscribeAnswer(await postForStatus(UPDATES_API_PATHS.subscribe, { email: address.data, turnstileToken: token }));
    // A sent sign-up hides the form, and the widget's container with it, so the widget goes first; any other answer
    // leaves the form to be tried again, with a fresh check.
    if (answer === 'sent') {
      turnstile.remove();
    } else {
      turnstile.reset();
    }
    stage.value = 'idle';
    if (answer === 'invalid-email') {
      showFieldError(COPY.updatesForm.emailInvalid);
      return;
    }
    outcome.value = answer;
    if (answer === 'sent') {
      nextTick(() => elements.outcome()?.focus());
    }
  }

  return { busy, email, fieldError, outcome, outcomeText, ready, sent, submit, submitLabel };
}
