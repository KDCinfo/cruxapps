<script setup lang="ts">
// The skip link (WCAG 2.4.1): the first thing on every page, out of sight until a keyboard reaches it. It moves focus to
// the page's <main> (tabindex="-1"), past the header, so the next Tab carries on from there. As the collection's toys
// have it (from the Orrery's).
//
// Once the page runs, the jump is made by script and leaves the address alone: the confirm page keeps its token in the
// address's fragment (keepsFragmentToken), which "#main" would replace. Before then it's a plain link to #main, so it
// works before the page hydrates, except on that page, where it waits (an <a> with no href isn't in the Tab order).
import { keepsFragmentToken, MAIN_ID } from '#shared/constants/site';
import { COPY } from '~/constants/copy';

const route = useRoute();
const mounted = ref(false);
const href = computed(() => (mounted.value || !keepsFragmentToken(route.path) ? `#${MAIN_ID}` : undefined));

// Focuses <main> without touching the address.
function skip(event: MouseEvent): void {
  const main = document.getElementById(MAIN_ID);
  if (main) {
    event.preventDefault();
    main.focus();
  }
}

onMounted(() => {
  mounted.value = true;
});
</script>

<template>
  <a
    class="skip-link"
    :href="href"
    @click="skip"
  >{{ COPY.skip }}</a>
</template>
