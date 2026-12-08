<script setup lang="ts">
// Terms (/terms): a directory of each toy's own terms. The collection's site has no terms of its own; its email
// about new toys is covered by the privacy page.
import { COPY } from '~/constants/copy';

usePageMeta({
  title: COPY.pages.termsTitle,
  description: COPY.pages.termsDescription,
});
</script>

<template>
  <PageFrame :heading="COPY.terms.heading">
    <p class="page__lead">
      {{ COPY.terms.lead }}
    </p>
    <ToyDirectory
      page="terms"
      :label="COPY.directory.termsLabel"
      :detail="COPY.directory.termsDetail"
    />
    <p class="page__note">
      {{ COPY.terms.note }}
    </p>
  </PageFrame>
</template>
