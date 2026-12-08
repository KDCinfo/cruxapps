<script setup lang="ts">
// Confirm your email (/updates/confirm): where the confirmation email's link lands. Built ahead of time as a shell;
// the browser reads the link's token from its fragment, and nothing happens until the button is pressed
// (useUpdatesConfirm). Kept out of search results, so the token never leaves the browser except to confirm. (From
// Clock of Ages'.)
import { PATHS } from '#shared/constants/site';
import { COPY } from '~/constants/copy';

usePageMeta({
  title: COPY.pages.confirmTitle,
  description: COPY.pages.confirmDescription,
  robots: 'noindex, nofollow',
});

const outcomeLine = useTemplateRef<HTMLElement>('outcomeLine');
const { buttonVisible, confirm, confirming, homeLinkVisible, outcomeText, ready, startAgainVisible } = useUpdatesConfirm({
  outcome: () => outcomeLine.value,
});
</script>

<template>
  <PageFrame :heading="COPY.pages.confirmHeading">
    <template v-if="buttonVisible">
      <p class="page__lead">
        {{ COPY.updatesConfirm.lead }}
      </p>
      <p class="page__actions">
        <button
          class="button"
          type="button"
          :disabled="!ready"
          :aria-disabled="confirming ? 'true' : undefined"
          @click="confirm"
        >
          {{ confirming ? COPY.updatesConfirm.confirming : COPY.updatesConfirm.button }}
        </button>
      </p>
    </template>
    <p
      ref="outcomeLine"
      class="confirm-page__outcome"
      role="status"
      tabindex="-1"
    >
      {{ outcomeText }}
    </p>
    <p
      v-if="homeLinkVisible"
      class="page__actions"
    >
      <NuxtLink
        class="text-link"
        :to="PATHS.home"
      >
        {{ COPY.updatesConfirm.home }}
      </NuxtLink>
    </p>
    <p
      v-if="startAgainVisible"
      class="page__actions"
    >
      <UpdatesPageLink
        class="text-link"
        to-form
      >
        {{ COPY.updatesConfirm.startAgain }}
      </UpdatesPageLink>
    </p>
  </PageFrame>
</template>

<style scoped>
.confirm-page__outcome {
  font-size: 16px;
  line-height: 1.7;
  margin: 0 0 18px;
  max-width: 590px;
}
</style>
