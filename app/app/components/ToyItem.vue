<script setup lang="ts">
// One toy in the collection, as a card: its picture, its label, name and words, the way to play it, and its small
// print behind a native <details>. Every word is in the prerendered HTML. The card's markup is the same in every look;
// the looks (assets/css/looks/) lay it out, and only the notebook shows the pencilled notes. A toy with its own colors
// gets them in the toy box and trading cards looks through its `toy--{id}` class.
import type { Toy } from '~/constants/toys';
import { COPY } from '~/constants/copy';

const props = defineProps<{
  toy: Toy;
}>();

const live = computed(() => props.toy.status === 'live' && props.toy.url !== null);
const titleId = computed(() => `${props.toy.id}-title`);
const shape = computed(() => (props.toy.image.width >= props.toy.image.height ? 'wide' : 'tall'));
</script>

<template>
  <article
    :id="toy.id"
    class="toy"
    :class="[`toy--${toy.id}`, `toy--${shape}`]"
    :aria-labelledby="titleId"
  >
    <p
      v-if="toy.notes"
      class="toy__scribble"
      aria-hidden="true"
    >
      {{ toy.notes.scribble }}
    </p>
    <figure class="toy__art">
      <img
        :src="toy.image.src"
        :alt="toy.alt"
        :width="toy.image.width"
        :height="toy.image.height"
        decoding="async"
      >
      <figcaption
        v-if="toy.notes"
        class="toy__caption"
      >
        {{ toy.notes.caption }}
      </figcaption>
    </figure>
    <div class="toy__words">
      <p class="toy__tag">
        <span class="toy__no">{{ COPY.toy.number(toy.number) }}</span> {{ toy.tag }}
      </p>
      <h3
        :id="titleId"
        class="toy__title"
      >
        {{ toy.title }}
      </h3>
      <p class="toy__line">
        {{ toy.subtitle }}
      </p>
      <p class="toy__what">
        {{ toy.description }}
      </p>
      <p class="toy__detail">
        {{ toy.detail }}
      </p>
      <p class="toy__category">
        {{ toy.category }}
      </p>
      <div class="toy__foot">
        <a
          v-if="live && toy.url"
          class="button toy__play"
          :href="toy.url"
        >
          {{ toy.cta }}<span class="visually-hidden"> {{ COPY.toy.opensSite }}</span>
        </a>
        <span
          v-else
          class="toy__pending"
        >{{ COPY.toy.inDevelopment }}</span>
        <details class="toy__print">
          <summary>{{ live ? COPY.toy.smallPrintFree : COPY.toy.smallPrint }}<span class="visually-hidden"> {{ COPY.toy.about }} {{ toy.title }}</span></summary>
          <p>{{ toy.note }}</p>
        </details>
      </div>
    </div>
  </article>
</template>
