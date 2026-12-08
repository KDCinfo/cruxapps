<script setup lang="ts">
// The look chooser on the home page: "Change daily" (the default) or one of the looks, kept on this device. The chosen
// button wears a push-pin. It only works once the app runs, so it stays hidden until mounted (the prerendered page
// and the hydrated one render the same hidden markup). State and storage are in composables/useLook.ts; styles in
// assets/css/frame.css.
import { LOOK_IDS, type LookChoice } from '#shared/constants/looks';
import { COPY } from '~/constants/copy';

const { choice, choose, ready, today } = useLook();

const OPTIONS: readonly { id: LookChoice; name: string }[] = [
  { id: 'daily', name: COPY.looks.daily },
  ...LOOK_IDS.map((id) => ({ id, name: COPY.looks.names[id] })),
];

// The line before the buttons: today's look, or the one being kept.
const status = computed(() => (choice.value === 'daily'
  ? COPY.looks.todayIs(COPY.looks.names[today.value])
  : COPY.looks.keeping(COPY.looks.names[choice.value])));
</script>

<template>
  <div
    class="looks"
    :hidden="!ready"
  >
    <fieldset class="looks__set">
      <legend class="looks__legend">
        {{ COPY.looks.legend }} <em>{{ status }}</em>
      </legend>
      <div class="looks__options">
        <label
          v-for="option in OPTIONS"
          :key="option.id"
          class="looks__option"
        >
          <input
            class="looks__input"
            type="radio"
            name="look"
            :value="option.id"
            :checked="choice === option.id"
            @change="choose(option.id)"
          >
          <span class="looks__pill">{{ option.name }}<small
            v-if="choice === 'daily' && option.id === today"
            class="looks__today"
          > {{ COPY.looks.today }}</small></span>
          <svg
            class="looks__pin"
            viewBox="0 0 20 24"
            aria-hidden="true"
          >
            <path
              class="looks__pin-needle"
              d="M10 13v10"
            />
            <circle
              class="looks__pin-head"
              cx="10"
              cy="8"
              r="7"
            />
            <circle
              class="looks__pin-shine"
              cx="7.5"
              cy="5.5"
              r="2"
            />
          </svg>
        </label>
      </div>
    </fieldset>
  </div>
</template>
