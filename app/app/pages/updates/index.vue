<script setup lang="ts">
// Updates (/updates): the sign-up for an email when a new toy joins the collection, then each toy's own updates on
// its own site. Built ahead of time; the form runs in the browser. Its content security policy is the only one that
// allows Cloudflare Turnstile (the form's bot check), so links here load it as a new page
// (components/UpdatesPageLink.vue). Without the email updates' settings (local builds, a Worker not yet set up) the
// form still shows, and says updates aren't available yet.
import { UPDATES_FORM_ID } from '#shared/constants/site';
import { COPY } from '~/constants/copy';

usePageMeta({
  title: COPY.pages.updatesTitle,
  description: COPY.pages.updatesDescription,
});
</script>

<template>
  <PageFrame :heading="COPY.updates.heading">
    <p class="page__lead">
      {{ COPY.updates.lead }}
    </p>

    <section
      :id="UPDATES_FORM_ID"
      class="updates-page__signup"
      aria-labelledby="updates-form-title"
    >
      <h2
        id="updates-form-title"
        class="updates-page__signup-title"
      >
        {{ COPY.updates.formHeading }}
      </h2>
      <p class="updates-page__signup-lead">
        {{ COPY.updates.formLead }}
      </p>
      <UpdatesSignup />
    </section>

    <section
      class="page__section"
      aria-labelledby="updates-by-app-title"
    >
      <h2 id="updates-by-app-title">
        {{ COPY.updates.byAppHeading }}
      </h2>
      <p>{{ COPY.updates.byAppLead }}</p>
      <ToyDirectory
        page="updates"
        :label="COPY.directory.updatesLabel"
        :detail="COPY.directory.updatesDetail"
      />
    </section>
  </PageFrame>
</template>

<style scoped>
/* The form sits on a card of its own, apart from the directory below it. */
.updates-page__signup {
  background: var(--surface);
  border: 1px solid var(--line);
  border-top: 4px solid var(--fill);
  padding: 24px clamp(16px, 4vw, 28px) 22px;
  scroll-margin-top: 16px;
}

.updates-page__signup-title {
  font-family: var(--font-display);
  font-size: 25px;
  font-weight: var(--display-weight);
  letter-spacing: var(--display-tracking);
  line-height: 1.3;
  margin: 0 0 8px;
}

.updates-page__signup-lead {
  color: var(--muted);
  font-size: 16px;
  line-height: 1.7;
  margin: 0 0 18px;
}
</style>
