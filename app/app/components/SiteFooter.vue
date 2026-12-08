<script setup lang="ts">
// The footer on every page: the collection's line, and its pages (Terms, Privacy, Updates) and who made it. Styles
// are in assets/css/frame.css, which the looks restyle.
import { OPERATOR_SITE, PATHS } from '#shared/constants/site';
import { COPY } from '~/constants/copy';
</script>

<template>
  <footer class="site-footer">
    <p>{{ COPY.nav.footLine }}</p>
    <nav :aria-label="COPY.nav.footLabel">
      <NuxtLink :to="PATHS.terms">
        {{ COPY.nav.terms }}
      </NuxtLink>
      <span aria-hidden="true"> · </span>
      <NuxtLink :to="PATHS.privacy">
        {{ COPY.nav.privacy }}
      </NuxtLink>
      <span aria-hidden="true"> · </span>
      <UpdatesPageLink>{{ COPY.nav.updates }}</UpdatesPageLink>
      <span aria-hidden="true"> · </span>
      {{ COPY.nav.madeBy }}
      <a :href="OPERATOR_SITE.url">{{ COPY.nav.operatorSite }} <span aria-hidden="true">↗</span></a>
    </nav>
  </footer>
</template>
