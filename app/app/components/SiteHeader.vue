<script setup lang="ts">
// The header on every page: the brand (the mark and "cruxially."), and the main links. The home page's sections are
// anchors on it, so from another page they load it and jump there. Styles are in assets/css/frame.css, which the looks
// restyle.
import { HOME_SECTION_IDS, PATHS } from '#shared/constants/site';
import { COPY } from '~/constants/copy';
</script>

<template>
  <header class="site-header">
    <NuxtLink
      class="brand"
      :to="PATHS.home"
      :aria-label="COPY.nav.brandLabel"
    >
      <!-- The mark, drawn so it takes the palette's colors: a ring, a C, and a speaker inside it. -->
      <svg
        class="brand__mark"
        viewBox="0 0 40 40"
        aria-hidden="true"
      >
        <circle
          class="brand__ring"
          cx="20"
          cy="20"
          r="18.5"
          stroke-width="2"
        />
        <path
          class="brand__c"
          d="M28.5 12.5A11 11 0 1 0 28.5 27.5"
          stroke-width="5"
        />
        <path
          class="brand__speaker"
          d="M17 17h3l5-4v14l-5-4h-3z"
        />
      </svg>
      <span class="brand__word no-wrap">crux<i>ially</i>.</span>
    </NuxtLink>
    <nav
      class="site-nav"
      :aria-label="COPY.nav.label"
    >
      <!-- Plain links: a NuxtLink would mark a section of the page you're on as the current page. -->
      <a :href="`${PATHS.home}#${HOME_SECTION_IDS.collection}`">{{ COPY.nav.collection }}</a>
      <a :href="`${PATHS.home}#${HOME_SECTION_IDS.about}`">{{ COPY.nav.about }}</a>
      <UpdatesPageLink>{{ COPY.nav.updates }}</UpdatesPageLink>
    </nav>
  </header>
</template>
