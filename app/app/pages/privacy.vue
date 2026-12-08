<script setup lang="ts">
// Privacy (/privacy): what cruxially.com itself does (it knows nothing about anyone unless they ask to hear about new
// toys), then each toy's own privacy page, then who runs the collection. The email section follows Clock of Ages'
// privacy page, for this site's one email.
import { LEGAL, PRIVACY_URLS } from '#shared/constants/legal';
import { CONTACT_EMAIL } from '#shared/constants/site';
import { CONFIRM_TOKEN_TTL_HOURS } from '#shared/constants/updates';
import { COPY } from '~/constants/copy';

usePageMeta({
  title: COPY.pages.privacyTitle,
  description: COPY.pages.privacyDescription,
});

const copy = COPY.privacy;
</script>

<template>
  <PageFrame
    :heading="copy.heading"
    :effective="LEGAL.effectiveDate"
  >
    <p class="page__lead">
      {{ copy.lead }}
    </p>

    <section
      class="page__section"
      aria-labelledby="privacy-toys-title"
    >
      <h2 id="privacy-toys-title">
        {{ copy.toysHeading }}
      </h2>
      <ToyDirectory
        page="privacy"
        :label="COPY.directory.privacyLabel"
        :detail="COPY.directory.privacyDetail"
      />
    </section>

    <section
      class="page__section"
      aria-labelledby="privacy-site-title"
    >
      <h2 id="privacy-site-title">
        {{ copy.siteHeading }}
      </h2>
      <ul class="page__points">
        <li
          v-for="line in copy.short"
          :key="line"
        >
          {{ line }}
        </li>
      </ul>

      <h3>{{ copy.emailHeading }}</h3>
      <p>
        {{ copy.emailLead }} <UpdatesPageLink>{{ COPY.nav.updates }}</UpdatesPageLink> {{ copy.emailLeadTail }}
      </p>
      <ul>
        <li>
          {{ copy.emailTurnstile }}
          <a
            :href="PRIVACY_URLS.turnstile"
            rel="external noopener"
          >{{ copy.emailTurnstileLink }}</a>.
        </li>
        <li>{{ copy.emailConfirm(CONFIRM_TOKEN_TTL_HOURS) }}</li>
        <li>
          {{ copy.emailResendLead }}
          <a
            :href="PRIVACY_URLS.resend"
            rel="external noopener"
          >{{ copy.emailResendLink }}</a>{{ copy.emailResendTail }}
        </li>
        <li>{{ copy.emailUse }}</li>
        <li>{{ copy.emailShared }}</li>
        <li>{{ copy.emailUnsubscribe }}</li>
        <li>{{ copy.emailAge }}</li>
      </ul>

      <h3>{{ copy.hostingHeading }}</h3>
      <p>
        {{ copy.hosting }}
        <a
          :href="PRIVACY_URLS.cloudflare"
          rel="external noopener"
        >{{ copy.hostingLink }}</a>{{ copy.hostingTail }}
      </p>

      <h3>{{ copy.childrenHeading }}</h3>
      <p>{{ copy.children }}</p>

      <h3>{{ copy.changesHeading }}</h3>
      <p>{{ copy.changes }}</p>
    </section>

    <section
      id="questions"
      class="page__section"
      aria-labelledby="privacy-questions-title"
    >
      <h2 id="privacy-questions-title">
        {{ copy.questionsHeading }}
      </h2>
      <p>{{ copy.operator }}</p>
      <p>{{ copy.receipts }}</p>
      <p>
        {{ copy.contact }} <a :href="`mailto:${CONTACT_EMAIL}`">{{ CONTACT_EMAIL }}</a> {{ copy.contactTail }}
      </p>
      <p>{{ copy.replies }}</p>
    </section>
  </PageFrame>
</template>
