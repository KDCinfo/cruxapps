<script setup lang="ts">
// The email sign-up form on /updates: one labeled field and one button, plus Turnstile's widget, which shows itself
// only if a visitor needs to interact with it. The logic is in useUpdatesSignup. (From Clock of Ages'.)
//
// The form never submits by itself: its button is disabled until the page has hydrated (so neither a press nor
// Enter does anything before the app can handle it), and it's `method="post"` regardless, so the address could never
// end up in a URL.
import { PATHS } from '#shared/constants/site';
import { EMAIL_MAX_LENGTH } from '#shared/constants/updates';
import { COPY } from '~/constants/copy';

const fieldId = useId();
const errorId = useId();
const field = useTemplateRef<HTMLInputElement>('field');
const outcomeLine = useTemplateRef<HTMLElement>('outcomeLine');
const widget = useTemplateRef<HTMLElement>('widget');

const signup = useUpdatesSignup({
  field: () => field.value,
  outcome: () => outcomeLine.value,
  widget: () => widget.value,
});
const { busy, email, fieldError, outcomeText, ready, sent, submitLabel } = signup;
</script>

<template>
  <div class="updates-signup">
    <form
      v-if="!sent"
      class="updates-signup__form"
      method="post"
      novalidate
      @submit.prevent="signup.submit"
    >
      <label
        class="field__label"
        :for="fieldId"
      >{{ COPY.updatesForm.emailLabel }}</label>
      <div class="updates-signup__row">
        <input
          :id="fieldId"
          ref="field"
          v-model="email"
          class="field__input updates-signup__input"
          :class="{ 'field__input--invalid': fieldError }"
          type="email"
          name="email"
          autocomplete="email"
          autocapitalize="off"
          spellcheck="false"
          required
          :maxlength="EMAIL_MAX_LENGTH"
          :aria-invalid="fieldError ? 'true' : undefined"
          :aria-describedby="fieldError ? errorId : undefined"
        >
        <button
          class="button updates-signup__submit"
          type="submit"
          :disabled="!ready"
          :aria-disabled="busy ? 'true' : undefined"
        >
          {{ submitLabel }}
        </button>
      </div>
      <p
        v-if="fieldError"
        :id="errorId"
        class="field__error"
      >
        {{ fieldError }}
      </p>
      <!-- Turnstile's widget, drawn here only when a visitor needs to interact with it. -->
      <div
        ref="widget"
        class="updates-signup__widget"
      />
    </form>
    <p
      ref="outcomeLine"
      class="updates-signup__outcome"
      :class="{ 'updates-signup__outcome--shown': outcomeText, 'updates-signup__outcome--sent': sent }"
      role="status"
      tabindex="-1"
    >
      {{ outcomeText }}
    </p>
    <p class="updates-signup__privacy">
      {{ COPY.updates.privacyNote }}
      <NuxtLink :to="PATHS.privacy">
        {{ COPY.updates.privacyLink }}
      </NuxtLink>
    </p>
  </div>
</template>

<style scoped>
.updates-signup__row {
  align-items: stretch;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.updates-signup__input {
  flex: 1 1 240px;
}

/* Empty until a submission has something to say, and not worth a gap until then. */
.updates-signup__outcome {
  font-size: 14px;
  line-height: 1.7;
  margin: 0;
}

.updates-signup__outcome--shown {
  margin-top: 12px;
}

/* Once the email is on its way, the line takes the form's place, set off by a rule in the accent. */
.updates-signup__outcome--sent {
  border-left: 2px solid var(--accent);
  font-weight: 600;
  padding-left: 12px;
}

.updates-signup__privacy {
  color: var(--muted);
  font-size: 14px;
  line-height: 1.7;
  margin: 14px 0 0;
}

.updates-signup__privacy a {
  color: var(--ink);
}
</style>
