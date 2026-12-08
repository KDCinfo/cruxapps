<script setup lang="ts">
// The frame the pages with words share (updates, privacy, terms, confirm, not found): the page's one h1, and its
// words through the slot (styled globally in assets/css/pages.css, in the current look's fonts).
import { formatCalendarDate } from '#shared/utils/time';
import { COPY } from '~/constants/copy';

const props = defineProps<{
  /** The page's one h1. */
  heading: string;
  /** When the page's words took effect, as YYYY-MM-DD (the privacy page), shown above them. */
  effective?: string;
}>();

const effectiveText = computed(() => (props.effective ? formatCalendarDate(props.effective) : null));
</script>

<template>
  <div class="page">
    <p
      v-if="effective && effectiveText"
      class="page__kicker"
    >
      {{ COPY.pages.effective }} <time :datetime="effective">{{ effectiveText }}</time>
    </p>
    <h1 class="page__title">
      {{ heading }}
    </h1>
    <slot />
  </div>
</template>
