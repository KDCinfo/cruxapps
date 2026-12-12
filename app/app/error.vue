<script setup lang="ts">
// Any address that doesn't exist (or a server error), in the site's own frame:
//   a few words and a way back. Without this file Nuxt shows its own error page,
//   whose inline style and script the CSP blocks.
//
import type { NuxtError } from '#app';
import { PATHS, SITE_NAME } from '#shared/constants/site';
import { COPY } from '~/constants/copy';

const props = defineProps<{ error: NuxtError }>();

const isNotFound = computed(() => props.error.statusCode === 404);
const heading = computed(() => (isNotFound.value ? COPY.notFound.heading : COPY.notFound.errorHeading));

usePageMeta({
  title: () => `${heading.value} · ${SITE_NAME}`,
  description: () => (isNotFound.value ? COPY.notFound.body : COPY.notFound.errorBody),
  path: null,
  robots: 'noindex',
});
</script>

<template>
  <NuxtLayout>
    <PageFrame :heading="heading">
      <p class="page__lead">
        {{ isNotFound ? COPY.notFound.body : COPY.notFound.errorBody }}
      </p>
      <p class="page__actions">
        <!-- A plain link, not a button: it goes somewhere, and it works before (or without) the app. Loading the home
             page afresh also leaves the error behind, which a route change inside the app would have to clear. -->
        <a
          class="text-link"
          :href="PATHS.home"
        >{{ COPY.notFound.link }}</a>
      </p>
    </PageFrame>
  </NuxtLayout>
</template>
