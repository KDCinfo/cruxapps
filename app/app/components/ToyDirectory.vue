<script setup lang="ts">
// A list of every live toy, each linking to one of its own pages (its updates, privacy page or terms), on its own
// site. The toys come from app/constants/toys.ts, so a new live toy appears here by itself.
import { LIVE_TOYS } from '~/constants/toys';

const props = defineProps<{
  /** The page on each toy's own site: its updates, privacy page or terms (each toy names them the same). */
  page: 'privacy' | 'terms' | 'updates';
  /** The list's name, for screen readers. */
  label: string;
  /** The small line under each toy's name, given its domain. */
  detail: (domain: string) => string;
}>();

const entries = computed(() => LIVE_TOYS.map((toy) => ({
  detail: props.detail(new URL(toy.url).host),
  href: `${toy.url}/${props.page}`,
  id: toy.id,
  title: toy.title,
})));
</script>

<template>
  <ul
    class="toy-directory"
    :aria-label="label"
  >
    <li
      v-for="entry in entries"
      :key="entry.id"
    >
      <a
        class="toy-directory__link"
        :href="entry.href"
      >
        <span>
          <span class="toy-directory__title">{{ entry.title }}</span>
          <span class="toy-directory__detail">{{ entry.detail }}</span>
        </span>
        <span
          class="toy-directory__arrow"
          aria-hidden="true"
        >↗</span>
      </a>
    </li>
  </ul>
</template>

<style scoped>
.toy-directory {
  border-top: 2px solid var(--fill);
  list-style: none;
  margin: 0;
  padding: 0;
}

.toy-directory li {
  border-bottom: 1px solid var(--line);
}

.toy-directory__link {
  align-items: center;
  display: flex;
  gap: 24px;
  justify-content: space-between;
  padding: 22px 0;
  text-decoration: none;
}

.toy-directory__title {
  display: block;
  font-family: var(--font-display);
  font-size: 25px;
  font-weight: var(--display-weight);
  letter-spacing: var(--display-tracking);
  line-height: 1.3;
}

.toy-directory__detail {
  color: var(--muted);
  display: block;
  font-size: 14px;
  line-height: 1.7;
  margin-top: 5px;
}

.toy-directory__arrow {
  color: var(--accent);
  font-size: 23px;
}

.toy-directory__link:hover .toy-directory__title {
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 6px;
}
</style>
