<script setup lang="ts">
// A link to /updates (with the email sign-up form) that always loads it as a new page, never as an in-app route
// change. That page's content security policy is the only one that allows Cloudflare Turnstile, and a browser keeps
// the policy of the page it loaded while the app moves between routes: arriving by NuxtLink would leave the form's
// bot check blocked. So every link to /updates is this component (tests/unit/updates-links.test.ts checks), and it's
// a plain <a>. On /updates itself it marks itself as the current page, as a NuxtLink would. (From Clock of Ages'.)
import { PATHS, UPDATES_FORM_ID } from '#shared/constants/site';

const props = defineProps<{
  /** Jump straight to the sign-up form rather than the top of the page. */
  toForm?: boolean;
}>();

const route = useRoute();

const href = computed(() => (props.toForm ? `${PATHS.updates}#${UPDATES_FORM_ID}` : PATHS.updates));
const current = computed(() => (!props.toForm && route.path === PATHS.updates ? 'page' : undefined));
</script>

<template>
  <a
    :href="href"
    :aria-current="current"
  ><slot /></a>
</template>
